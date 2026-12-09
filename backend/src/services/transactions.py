from datetime import date

from sqlalchemy.exc import IntegrityError
from sqlmodel import Session

from src.auth.context import AuthContext
from src.models.schemas import BillPaymentCreate, ExpenseCreate, IncomeCreate, SavingsContributionCreate
from src.models.tables import BillPayment, Expense, Income, SavingsContribution
from src.repositories.transactions import account, bill, budget_limit, category, get_bill_payment, get_expense, get_income, get_savings_contribution, income_source, is_bill_period_scheduled, list_bill_payments, list_expenses, list_income, list_savings_contributions, member, monthly_expense_total, savings_goal, update_balance
from src.services.errors import ConflictError, ForbiddenError, NotFoundError, ServiceError, ValidationError


def _actor_member_id(ctx: AuthContext, requested: int | None) -> int:
    if requested is None or requested == ctx.member_id: return ctx.member_id
    if ctx.role != "Admin": raise ForbiddenError("You can only record your own transactions")
    return requested

def _scope(ctx: AuthContext, requested: int | None) -> int | None:
    if ctx.role == "Admin": return requested
    if requested not in (None, ctx.member_id): raise ForbiddenError("You can only view your own records")
    return ctx.member_id

def _member_and_account(session: Session, ctx: AuthContext, member_id: int | None, account_id: int):
    actor = _actor_member_id(ctx, member_id)
    member_record = member(session, ctx.household_id, actor)
    if not member_record: raise NotFoundError("Member not found")
    if not member_record.is_active: raise ServiceError("Member is inactive")
    account_record = account(session, ctx.household_id, account_id)
    if not account_record: raise NotFoundError("Account not found")
    if ctx.role == "Dependent" and account_record.owner_member_id != ctx.member_id: raise ForbiddenError("Dependents can only use their own accounts")
    return actor, account_record

def create_income(session: Session, ctx: AuthContext, data: IncomeCreate):
    actor, _ = _member_and_account(session, ctx, data.member_id, data.account_id)
    cat = category(session, ctx.household_id, data.category_id)
    if not cat: raise NotFoundError("Category not found")
    if cat.category_type != "Income": raise ServiceError("Income requires an Income category")
    if not income_source(session, ctx.household_id, data.income_source_id): raise NotFoundError("Income source not found")
    income = Income(member_id=actor, account_id=data.account_id, category_id=data.category_id, income_source_id=data.income_source_id, amount=data.amount, transaction_date=data.transaction_date, description=data.description)
    session.add(income)
    if not update_balance(session, ctx.household_id, data.account_id, data.amount, True): raise ServiceError("Account balance could not be updated")
    try: session.flush(); session.refresh(income); return income
    except IntegrityError as exc: raise ConflictError("Income could not be recorded") from exc

def _expense(session, ctx, member_id, account_id, category_id, amount, transaction_date, description):
    actor, _ = _member_and_account(session, ctx, member_id, account_id)
    cat = category(session, ctx.household_id, category_id)
    if not cat: raise NotFoundError("Category not found")
    if cat.category_type != "Expense": raise ServiceError("Expense requires an Expense category")
    if not cat.is_active: raise ServiceError("Category is inactive")
    expense = Expense(member_id=actor, account_id=account_id, category_id=category_id, amount=amount, transaction_date=transaction_date, description=description)
    session.add(expense)
    if not update_balance(session, ctx.household_id, account_id, amount, False): raise ServiceError("Insufficient account balance")
    session.flush(); session.refresh(expense)
    month = transaction_date.replace(day=1)
    limit = budget_limit(session, ctx.household_id, category_id, month)
    total = monthly_expense_total(session, ctx.household_id, category_id, month)
    return expense, bool(limit is not None and limit > 0 and total >= limit * 80 / 100), bool(limit is not None and total > limit)

def create_expense(session: Session, ctx: AuthContext, data: ExpenseCreate): return _expense(session, ctx, data.member_id, data.account_id, data.category_id, data.amount, data.transaction_date, data.description)

def create_bill_payment(session: Session, ctx: AuthContext, data: BillPaymentCreate):
    if data.period_month.day != 1: raise ServiceError("period_month must be the first day of a month")
    bill_record = bill(session, ctx.household_id, data.bill_id)
    if not bill_record: raise NotFoundError("Bill not found")
    if not bill_record.is_active: raise ServiceError("Bill is not active")
    if not is_bill_period_scheduled(session, ctx.household_id, data.bill_id, data.period_month): raise ServiceError("period_month is not a scheduled due period for this bill")
    if data.category_id != bill_record.category_id: raise ServiceError("Bill payment category must match the bill category")
    expense, warning, over = _expense(session, ctx, data.member_id, data.account_id, data.category_id, data.amount, data.transaction_date, data.description)
    payment = BillPayment(bill_id=data.bill_id, expense_id=expense.expense_id, period_month=data.period_month); session.add(payment)
    try: session.flush(); return payment, warning, over
    except IntegrityError as exc: raise ConflictError("This bill has already been paid for that month") from exc

def create_savings_contribution(session: Session, ctx: AuthContext, data: SavingsContributionCreate):
    actor, _ = _member_and_account(session, ctx, data.member_id, data.account_id)
    goal_record = savings_goal(session, ctx.household_id, data.goal_id)
    if not goal_record: raise NotFoundError("Savings goal not found")
    if not goal_record.is_active: raise ServiceError("Savings goal is not active")
    contribution = SavingsContribution(goal_id=data.goal_id, member_id=actor, account_id=data.account_id, amount=data.amount, contribution_date=data.contribution_date, description=data.description); session.add(contribution)
    if not update_balance(session, ctx.household_id, data.account_id, data.amount, False): raise ServiceError("Insufficient account balance")
    session.flush(); session.refresh(contribution); return contribution

def _validate_date_range(from_date, to_date):
    if from_date is not None and to_date is not None and from_date > to_date: raise ValidationError("from date must be before or equal to to date")
def get_income_by_id(session, ctx, income_id):
    item = get_income(session, ctx.household_id, income_id, _scope(ctx, None))
    if not item: raise NotFoundError("Income record not found")
    return item
def list_all_income(session, ctx, member_id=None, category_id=None, from_date=None, to_date=None):
    _validate_date_range(from_date, to_date); return list_income(session, ctx.household_id, _scope(ctx, member_id), category_id, from_date, to_date)
def get_expense_by_id(session, ctx, expense_id):
    item = get_expense(session, ctx.household_id, expense_id, _scope(ctx, None))
    if not item: raise NotFoundError("Expense record not found")
    return item
def list_all_expenses(session, ctx, member_id=None, category_id=None, from_date=None, to_date=None):
    _validate_date_range(from_date, to_date); return list_expenses(session, ctx.household_id, _scope(ctx, member_id), category_id, from_date, to_date)
def get_bill_payment_by_id(session, ctx, payment_id):
    item = get_bill_payment(session, ctx.household_id, payment_id, _scope(ctx, None))
    if not item: raise NotFoundError("Bill payment record not found")
    return item
def list_all_bill_payments(session, ctx, member_id=None, category_id=None, from_date=None, to_date=None):
    _validate_date_range(from_date, to_date); return list_bill_payments(session, ctx.household_id, _scope(ctx, member_id), category_id, from_date, to_date)
def get_savings_contribution_by_id(session, ctx, contribution_id):
    item = get_savings_contribution(session, ctx.household_id, contribution_id, _scope(ctx, None))
    if not item: raise NotFoundError("Savings contribution record not found")
    return item
def list_all_savings_contributions(session, ctx, member_id=None, from_date=None, to_date=None):
    _validate_date_range(from_date, to_date); return list_savings_contributions(session, ctx.household_id, _scope(ctx, member_id), from_date, to_date)

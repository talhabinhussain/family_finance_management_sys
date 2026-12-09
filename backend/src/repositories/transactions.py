from datetime import date
from decimal import Decimal

from sqlalchemy import text
from sqlmodel import Session, select

from src.models.tables import Account, Bill, BillPayment, Category, Expense, Income, IncomeSource, Member, SavingsContribution, SavingsGoal


def member(session: Session, household_id: int, member_id: int) -> Member | None:
    return session.exec(select(Member).where(Member.member_id == member_id, Member.household_id == household_id)).first()

def account(session: Session, household_id: int, account_id: int) -> Account | None:
    return session.exec(select(Account).where(Account.account_id == account_id, Account.household_id == household_id)).first()

def category(session: Session, household_id: int, category_id: int) -> Category | None:
    return session.exec(select(Category).where(Category.category_id == category_id, Category.household_id == household_id)).first()

def income_source(session: Session, household_id: int, income_source_id: int) -> IncomeSource | None:
    return session.exec(select(IncomeSource).where(IncomeSource.income_source_id == income_source_id, IncomeSource.household_id == household_id)).first()

def bill(session: Session, household_id: int, bill_id: int) -> Bill | None:
    return session.exec(select(Bill).where(Bill.bill_id == bill_id, Bill.household_id == household_id)).first()

def savings_goal(session: Session, household_id: int, goal_id: int) -> SavingsGoal | None:
    return session.exec(select(SavingsGoal).where(SavingsGoal.goal_id == goal_id, SavingsGoal.household_id == household_id)).first()

def update_balance(session: Session, household_id: int, account_id: int, amount: Decimal, increase: bool) -> bool:
    statement = text(
        "UPDATE account SET balance = balance " + ("+" if increase else "-") +
        " :amount WHERE account_id = :account_id AND household_id = :household_id" +
        (" AND balance >= :amount" if not increase else "")
    )
    result = session.execute(statement, {"amount": amount, "account_id": account_id, "household_id": household_id})
    return result.rowcount == 1

def monthly_expense_total(session: Session, household_id: int, category_id: int, month) -> Decimal:
    result = session.execute(text("SELECT COALESCE(SUM(e.amount), 0) FROM expense e JOIN account a ON a.account_id = e.account_id WHERE e.category_id = :category_id AND a.household_id = :household_id AND e.transaction_date >= :month AND e.transaction_date < (:month + INTERVAL '1 month')"), {"category_id": category_id, "household_id": household_id, "month": month})
    return result.scalar_one()

def budget_limit(session: Session, household_id: int, category_id: int, month) -> Decimal | None:
    result = session.execute(text("SELECT limit_amount FROM budget WHERE household_id = :household_id AND category_id = :category_id AND budget_month = :month"), {"household_id": household_id, "category_id": category_id, "month": month})
    return result.scalar_one_or_none()

def is_bill_period_scheduled(session: Session, household_id: int, bill_id: int, period_month: date) -> bool:
    result = session.execute(text("SELECT 1 FROM v_bill_schedule WHERE household_id = :household_id AND bill_id = :bill_id AND period_month = :period_month LIMIT 1"), {"household_id": household_id, "bill_id": bill_id, "period_month": period_month})
    return result.scalar_one_or_none() is not None

def _transaction_query(model, household_id: int, owner_member_id: int | None = None):
    query = select(model).join(Account, Account.account_id == model.account_id).where(Account.household_id == household_id)
    if owner_member_id is not None:
        query = query.where(model.member_id == owner_member_id)
    return query

def get_income(session: Session, household_id: int, income_id: int, owner_member_id: int | None = None) -> Income | None:
    return session.exec(_transaction_query(Income, household_id, owner_member_id).where(Income.income_id == income_id)).first()

def list_income(session: Session, household_id: int, member_id: int | None = None, category_id: int | None = None, from_date: date | None = None, to_date: date | None = None) -> list[Income]:
    query = _transaction_query(Income, household_id, member_id)
    if category_id is not None: query = query.where(Income.category_id == category_id)
    if from_date is not None: query = query.where(Income.transaction_date >= from_date)
    if to_date is not None: query = query.where(Income.transaction_date <= to_date)
    return list(session.exec(query.order_by(Income.transaction_date.desc(), Income.income_id.desc())).all())

def get_expense(session: Session, household_id: int, expense_id: int, owner_member_id: int | None = None) -> Expense | None:
    return session.exec(_transaction_query(Expense, household_id, owner_member_id).where(Expense.expense_id == expense_id)).first()

def list_expenses(session: Session, household_id: int, member_id: int | None = None, category_id: int | None = None, from_date: date | None = None, to_date: date | None = None) -> list[Expense]:
    query = _transaction_query(Expense, household_id, member_id)
    if category_id is not None: query = query.where(Expense.category_id == category_id)
    if from_date is not None: query = query.where(Expense.transaction_date >= from_date)
    if to_date is not None: query = query.where(Expense.transaction_date <= to_date)
    return list(session.exec(query.order_by(Expense.transaction_date.desc(), Expense.expense_id.desc())).all())

def get_bill_payment(session: Session, household_id: int, payment_id: int, owner_member_id: int | None = None) -> BillPayment | None:
    query = select(BillPayment).join(Bill, Bill.bill_id == BillPayment.bill_id).join(Expense, Expense.expense_id == BillPayment.expense_id).where(BillPayment.bill_payment_id == payment_id, Bill.household_id == household_id)
    if owner_member_id is not None: query = query.where(Expense.member_id == owner_member_id)
    return session.exec(query).first()

def list_bill_payments(session: Session, household_id: int, member_id: int | None = None, category_id: int | None = None, from_date: date | None = None, to_date: date | None = None) -> list[BillPayment]:
    query = select(BillPayment).join(Bill, Bill.bill_id == BillPayment.bill_id).join(Expense, Expense.expense_id == BillPayment.expense_id).where(Bill.household_id == household_id)
    if member_id is not None: query = query.where(Expense.member_id == member_id)
    if category_id is not None: query = query.where(Expense.category_id == category_id)
    if from_date is not None: query = query.where(Expense.transaction_date >= from_date)
    if to_date is not None: query = query.where(Expense.transaction_date <= to_date)
    return list(session.exec(query.order_by(BillPayment.bill_payment_id.desc())).all())

def get_savings_contribution(session: Session, household_id: int, contribution_id: int, owner_member_id: int | None = None) -> SavingsContribution | None:
    query = select(SavingsContribution).join(SavingsGoal, SavingsGoal.goal_id == SavingsContribution.goal_id).where(SavingsContribution.contribution_id == contribution_id, SavingsGoal.household_id == household_id)
    if owner_member_id is not None: query = query.where(SavingsContribution.member_id == owner_member_id)
    return session.exec(query).first()

def list_savings_contributions(session: Session, household_id: int, member_id: int | None = None, from_date: date | None = None, to_date: date | None = None) -> list[SavingsContribution]:
    query = select(SavingsContribution).join(SavingsGoal, SavingsGoal.goal_id == SavingsContribution.goal_id).where(SavingsGoal.household_id == household_id)
    if member_id is not None: query = query.where(SavingsContribution.member_id == member_id)
    if from_date is not None: query = query.where(SavingsContribution.contribution_date >= from_date)
    if to_date is not None: query = query.where(SavingsContribution.contribution_date <= to_date)
    return list(session.exec(query.order_by(SavingsContribution.contribution_date.desc(), SavingsContribution.contribution_id.desc())).all())

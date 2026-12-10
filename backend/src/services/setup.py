from sqlalchemy.exc import IntegrityError
from sqlmodel import Session

from src.auth.context import AuthContext
from src.auth.security import hash_password
from src.models.schemas import *
from src.models.tables import Account, Bill, Budget, Category, IncomeSource, Member, SavingsGoal, UserAccount
from src.repositories.crud import create, delete, update
from src.repositories.setup import (
    count_active_admins,
    get_account as repo_get_account,
    get_bill as repo_get_bill,
    get_budget as repo_get_budget,
    get_category as repo_get_category,
    get_income_source as repo_get_income_source,
    get_member as repo_get_member,
    get_savings_goal as repo_get_savings_goal,
    has_active_bill_for_category,
    list_accounts as repo_list_accounts,
    list_bills as repo_list_bills,
    list_budgets as repo_list_budgets,
    list_categories as repo_list_categories,
    list_income_sources as repo_list_income_sources,
    list_members as repo_list_members,
    list_savings_goals as repo_list_savings_goals,
)
from src.services.errors import ConflictError, ForbiddenError, NotFoundError, ServiceError


def _create(session, item):
    try: return create(session, item)
    except IntegrityError as exc: session.rollback(); raise ConflictError("The record conflicts with an existing record or database constraint") from exc

def _update(session, item, values):
    try: return update(session, item, values)
    except IntegrityError as exc: session.rollback(); raise ConflictError("The update conflicts with an existing record or database constraint") from exc

def _delete(session, item):
    try: delete(session, item)
    except IntegrityError as exc: session.rollback(); raise ConflictError("Cannot delete record because dependent records exist") from exc

def create_member(session: Session, ctx: AuthContext, data: MemberCreate): return _create(session, Member(household_id=ctx.household_id, full_name=data.full_name, role=data.role.value, date_of_birth=data.date_of_birth, avatar_key=data.avatar_key))
def get_member(session: Session, ctx: AuthContext, member_id: int):
    item = repo_get_member(session, ctx.household_id, member_id)
    if not item: raise NotFoundError("Member not found")
    return item
def get_member_scoped(session, household_id, member_id): return repo_get_member(session, household_id, member_id)
def list_members(session, ctx): return repo_list_members(session, ctx.household_id)
def update_member(session, ctx, member_id, data):
    item = get_member(session, ctx, member_id); values = data.model_dump(exclude_unset=True)
    if "role" in values and hasattr(values["role"], "value"): values["role"] = values["role"].value
    result = _update(session, item, values)
    if count_active_admins(session, ctx.household_id) == 0: raise ConflictError("A household must keep at least one active Admin")
    return result
def create_member_login(session, ctx, member_id, data):
    member = get_member(session, ctx, member_id)
    try: return _create(session, UserAccount(member_id=member.member_id, email=data.email, password_hash=hash_password(data.password.get_secret_value())))
    except IntegrityError as exc: session.rollback(); raise ConflictError("This member already has a login or the email is in use") from exc

def create_account(session, ctx, data):
    if data.owner_member_id is not None and not get_member_scoped(session, ctx.household_id, data.owner_member_id): raise NotFoundError("Owner member not found")
    return _create(session, Account(household_id=ctx.household_id, account_name=data.account_name, account_type=data.account_type.value, owner_member_id=data.owner_member_id, opening_balance=data.opening_balance, balance=data.opening_balance))
def get_account(session, ctx, account_id):
    item = repo_get_account(session, ctx.household_id, account_id)
    if not item or (ctx.role == "Dependent" and item.owner_member_id != ctx.member_id): raise NotFoundError("Account not found")
    return item
def list_accounts(session, ctx): return repo_list_accounts(session, ctx.household_id, ctx.member_id if ctx.role == "Dependent" else None)
def update_account(session, ctx, account_id, data):
    item = get_account(session, ctx, account_id); values = data.model_dump(exclude_unset=True)
    if "owner_member_id" in values and values["owner_member_id"] is not None and not get_member_scoped(session, ctx.household_id, values["owner_member_id"]): raise NotFoundError("Owner member not found")
    if "account_type" in values and hasattr(values["account_type"], "value"): values["account_type"] = values["account_type"].value
    return _update(session, item, values)
def delete_account(session, ctx, account_id): _delete(session, get_account(session, ctx, account_id))

def create_category(session, ctx, data):
    try: return create(session, Category(household_id=ctx.household_id, category_name=data.category_name, category_type=data.category_type.value, is_active=True))
    except IntegrityError as exc: session.rollback(); raise ConflictError("A category with this name already exists for that type") from exc
def get_category(session, ctx, category_id):
    item = repo_get_category(session, ctx.household_id, category_id)
    if not item: raise NotFoundError("Category not found")
    return item
def list_categories(session, ctx, category_type=None, active_only=False): return repo_list_categories(session, ctx.household_id, category_type.value if category_type else None, active_only)
def update_category(session, ctx, category_id, data):
    item = get_category(session, ctx, category_id); values = data.model_dump(exclude_unset=True)
    if values.get("is_active") is False and has_active_bill_for_category(session, ctx.household_id, category_id): raise ConflictError("Cannot deactivate: an active bill uses this category")
    try: return update(session, item, values)
    except IntegrityError as exc: session.rollback(); raise ConflictError("A category with this name already exists for that type") from exc
def delete_category(session, ctx, category_id): _delete(session, get_category(session, ctx, category_id))

def create_income_source(session, ctx, data): return _create(session, IncomeSource(household_id=ctx.household_id, source_name=data.source_name))
def get_income_source(session, ctx, source_id):
    item = repo_get_income_source(session, ctx.household_id, source_id)
    if not item: raise NotFoundError("Income source not found")
    return item
def list_income_sources(session, ctx): return repo_list_income_sources(session, ctx.household_id)
def update_income_source(session, ctx, source_id, data): return _update(session, get_income_source(session, ctx, source_id), data.model_dump(exclude_unset=True))
def delete_income_source(session, ctx, source_id): _delete(session, get_income_source(session, ctx, source_id))

def create_budget(session, ctx, data):
    if data.budget_month.day != 1: raise ServiceError("budget_month must be the first day of a month")
    category = repo_get_category(session, ctx.household_id, data.category_id)
    if not category: raise NotFoundError("Category not found")
    if category.category_type != "Expense": raise ServiceError("Budgets require an Expense category")
    return _create(session, Budget(household_id=ctx.household_id, **data.model_dump()))
def get_budget(session, ctx, budget_id):
    item = repo_get_budget(session, ctx.household_id, budget_id)
    if not item: raise NotFoundError("Budget not found")
    return item
def list_budgets(session, ctx): return repo_list_budgets(session, ctx.household_id)
def update_budget(session, ctx, budget_id, data): return _update(session, get_budget(session, ctx, budget_id), data.model_dump(exclude_unset=True))
def delete_budget(session, ctx, budget_id): _delete(session, get_budget(session, ctx, budget_id))

def create_bill(session, ctx, data):
    category = repo_get_category(session, ctx.household_id, data.category_id)
    if not category: raise NotFoundError("Category not found")
    if category.category_type != "Expense": raise ServiceError("Bills require an Expense category")
    return _create(session, Bill(household_id=ctx.household_id, bill_name=data.bill_name, amount_due=data.amount_due, due_date=data.due_date, recurrence=data.recurrence.value, category_id=data.category_id))
def get_bill(session, ctx, bill_id):
    item = repo_get_bill(session, ctx.household_id, bill_id)
    if not item: raise NotFoundError("Bill not found")
    return item
def list_bills(session, ctx): return repo_list_bills(session, ctx.household_id)
def update_bill(session, ctx, bill_id, data):
    values = data.model_dump(exclude_unset=True)
    if "recurrence" in values and hasattr(values["recurrence"], "value"): values["recurrence"] = values["recurrence"].value
    return _update(session, get_bill(session, ctx, bill_id), values)

def create_savings_goal(session, ctx, data):
    creator = data.created_by_member_id if data.created_by_member_id is not None else ctx.member_id
    if creator != ctx.member_id and ctx.role != "Admin": raise ForbiddenError("You can only create goals for yourself")
    member = get_member_scoped(session, ctx.household_id, creator)
    if not member or not member.is_active: raise NotFoundError("Member not found")
    return _create(session, SavingsGoal(household_id=ctx.household_id, goal_name=data.goal_name, target_amount=data.target_amount, target_date=data.target_date, created_by_member_id=creator))
def get_savings_goal(session, ctx, goal_id):
    item = repo_get_savings_goal(session, ctx.household_id, goal_id)
    if not item: raise NotFoundError("Savings goal not found")
    return item
def list_savings_goals(session, ctx): return repo_list_savings_goals(session, ctx.household_id)
def update_savings_goal(session, ctx, goal_id, data): return _update(session, get_savings_goal(session, ctx, goal_id), data.model_dump(exclude_unset=True))

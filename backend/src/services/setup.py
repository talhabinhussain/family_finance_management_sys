from sqlalchemy.exc import IntegrityError
from sqlmodel import Session

from src.models.schemas import (
    AccountCreate, AccountUpdate, BillCreate, BillUpdate, BudgetCreate, BudgetUpdate,
    CategoryCreate, CategoryUpdate, IncomeSourceCreate, IncomeSourceUpdate,
    MemberCreate, MemberUpdate, SavingsGoalCreate, SavingsGoalUpdate,
)
from src.models.tables import Account, Bill, Budget, Category, CategoryType, IncomeSource, Member, SavingsGoal
from src.repositories.crud import create, delete, list_all, update
from src.repositories.setup import (
    get_account as repo_get_account,
    get_bill as repo_get_bill,
    get_budget as repo_get_budget,
    get_category as repo_get_category,
    get_income_source as repo_get_income_source,
    get_member as repo_get_member,
    get_savings_goal as repo_get_savings_goal,
    has_active_bill_for_category,
    list_categories as repo_list_categories,
)
from src.services.errors import ConflictError, NotFoundError, ServiceError


def _create(session: Session, item):
    try:
        return create(session, item)
    except IntegrityError as exc:
        session.rollback()
        raise ConflictError("The record conflicts with an existing record or database constraint") from exc


def _update(session: Session, item, updates: dict):
    try:
        return update(session, item, updates)
    except IntegrityError as exc:
        session.rollback()
        raise ConflictError("The update conflicts with an existing record or database constraint") from exc


def _delete(session: Session, item):
    try:
        delete(session, item)
    except IntegrityError as exc:
        session.rollback()
        raise ConflictError("Cannot delete record because dependent records exist") from exc



def create_member(session: Session, data: MemberCreate) -> Member:
    member = Member(
        full_name=data.full_name,
        role=data.role.value,
        date_of_birth=data.date_of_birth,
    )
    return _create(session, member)


def get_member(session: Session, member_id: int) -> Member:
    member = repo_get_member(session, member_id)
    if not member:
        raise NotFoundError("Member not found")
    return member


def list_members(session: Session) -> list[Member]:
    return list_all(session, Member)


def update_member(session: Session, member_id: int, data: MemberUpdate) -> Member:
    member = get_member(session, member_id)
    values = data.model_dump(exclude_unset=True)
    if "role" in values and hasattr(values["role"], "value"):
        values["role"] = values["role"].value
    return _update(session, member, values)


def create_account(session: Session, data: AccountCreate) -> Account:
    if data.owner_member_id is not None and not repo_get_member(session, data.owner_member_id):
        raise NotFoundError("Owner member not found")
    account = Account(
        account_name=data.account_name,
        account_type=data.account_type.value,
        owner_member_id=data.owner_member_id,
        opening_balance=data.opening_balance,
        balance=data.opening_balance,
    )
    return _create(session, account)


def get_account(session: Session, account_id: int) -> Account:
    account = repo_get_account(session, account_id)
    if not account:
        raise NotFoundError("Account not found")
    return account


def list_accounts(session: Session) -> list[Account]:
    return list_all(session, Account)


def update_account(session: Session, account_id: int, data: AccountUpdate) -> Account:
    account = get_account(session, account_id)
    values = data.model_dump(exclude_unset=True)
    if "owner_member_id" in values and values["owner_member_id"] is not None:
        if not repo_get_member(session, values["owner_member_id"]):
            raise NotFoundError("Owner member not found")
    if "account_type" in values and hasattr(values["account_type"], "value"):
        values["account_type"] = values["account_type"].value
    return _update(session, account, values)


def delete_account(session: Session, account_id: int) -> None:
    account = get_account(session, account_id)
    _delete(session, account)


def create_category(session: Session, data: CategoryCreate) -> Category:
    try:
        return create(
            session,
            Category(
                category_name=data.category_name,
                category_type=data.category_type.value,
                is_active=True,
            ),
        )
    except IntegrityError as exc:
        session.rollback()
        raise ConflictError("A category with this name already exists for that type") from exc


def get_category(session: Session, category_id: int) -> Category:
    cat = repo_get_category(session, category_id)
    if not cat:
        raise NotFoundError("Category not found")
    return cat


def list_categories(
    session: Session,
    category_type: CategoryType | None = None,
    active_only: bool = False,
) -> list[Category]:
    return repo_list_categories(
        session,
        category_type.value if category_type is not None else None,
        active_only,
    )


def update_category(session: Session, category_id: int, data: CategoryUpdate) -> Category:
    cat = get_category(session, category_id)
    values = data.model_dump(exclude_unset=True)
    if values.get("is_active") is False:
        if has_active_bill_for_category(session, category_id):
            raise ConflictError("Cannot deactivate: an active bill uses this category")
    try:
        return update(session, cat, values)
    except IntegrityError as exc:
        session.rollback()
        raise ConflictError("A category with this name already exists for that type") from exc


def delete_category(session: Session, category_id: int) -> None:
    cat = get_category(session, category_id)
    _delete(session, cat)


def create_income_source(session: Session, data: IncomeSourceCreate) -> IncomeSource:
    return _create(session, IncomeSource.model_validate(data))


def get_income_source(session: Session, source_id: int) -> IncomeSource:
    source = repo_get_income_source(session, source_id)
    if not source:
        raise NotFoundError("Income source not found")
    return source


def list_income_sources(session: Session) -> list[IncomeSource]:
    return list_all(session, IncomeSource)


def update_income_source(session: Session, source_id: int, data: IncomeSourceUpdate) -> IncomeSource:
    source = get_income_source(session, source_id)
    values = data.model_dump(exclude_unset=True)
    return _update(session, source, values)


def delete_income_source(session: Session, source_id: int) -> None:
    source = get_income_source(session, source_id)
    _delete(session, source)


def create_budget(session: Session, data: BudgetCreate) -> Budget:
    if data.budget_month.day != 1:
        raise ServiceError("budget_month must be the first day of a month")
    category = repo_get_category(session, data.category_id)
    if not category:
        raise NotFoundError("Category not found")
    if category.category_type != "Expense":
        raise ServiceError("Budgets require an Expense category")
    return _create(session, Budget.model_validate(data))


def get_budget(session: Session, budget_id: int) -> Budget:
    budget = repo_get_budget(session, budget_id)
    if not budget:
        raise NotFoundError("Budget not found")
    return budget


def list_budgets(session: Session) -> list[Budget]:
    return list_all(session, Budget)


def update_budget(session: Session, budget_id: int, data: BudgetUpdate) -> Budget:
    budget = get_budget(session, budget_id)
    values = data.model_dump(exclude_unset=True)
    return _update(session, budget, values)


def delete_budget(session: Session, budget_id: int) -> None:
    budget = get_budget(session, budget_id)
    _delete(session, budget)


def create_bill(session: Session, data: BillCreate) -> Bill:
    category = repo_get_category(session, data.category_id)
    if not category:
        raise NotFoundError("Category not found")
    if category.category_type != "Expense":
        raise ServiceError("Bills require an Expense category")
    return _create(
        session,
        Bill(
            bill_name=data.bill_name,
            amount_due=data.amount_due,
            due_date=data.due_date,
            recurrence=data.recurrence.value,
            category_id=data.category_id,
        ),
    )



def get_bill(session: Session, bill_id: int) -> Bill:
    bill = repo_get_bill(session, bill_id)
    if not bill:
        raise NotFoundError("Bill not found")
    return bill


def list_bills(session: Session) -> list[Bill]:
    return list_all(session, Bill)


def update_bill(session: Session, bill_id: int, data: BillUpdate) -> Bill:
    bill = get_bill(session, bill_id)
    values = data.model_dump(exclude_unset=True)
    if "recurrence" in values and hasattr(values["recurrence"], "value"):
        values["recurrence"] = values["recurrence"].value
    return _update(session, bill, values)


def create_savings_goal(session: Session, data: SavingsGoalCreate) -> SavingsGoal:
    if not repo_get_member(session, data.created_by_member_id):
        raise NotFoundError("Member not found")
    return _create(session, SavingsGoal.model_validate(data))


def get_savings_goal(session: Session, goal_id: int) -> SavingsGoal:
    goal = repo_get_savings_goal(session, goal_id)
    if not goal:
        raise NotFoundError("Savings goal not found")
    return goal


def list_savings_goals(session: Session) -> list[SavingsGoal]:
    return list_all(session, SavingsGoal)


def update_savings_goal(session: Session, goal_id: int, data: SavingsGoalUpdate) -> SavingsGoal:
    goal = get_savings_goal(session, goal_id)
    values = data.model_dump(exclude_unset=True)
    return _update(session, goal, values)


def list_model(session: Session, model):
    return list_all(session, model)


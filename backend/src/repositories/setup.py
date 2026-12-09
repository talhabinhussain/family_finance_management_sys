from sqlmodel import Session, select

from src.models.tables import Account, Bill, Budget, Category, IncomeSource, Member, SavingsGoal
from src.repositories.crud import get_owned, list_owned


def get_member(session: Session, household_id: int, member_id: int) -> Member | None:
    return get_owned(session, Member, "member_id", member_id, household_id)


def list_members(session: Session, household_id: int) -> list[Member]:
    return list_owned(session, Member, household_id)


def get_account(session: Session, household_id: int, account_id: int) -> Account | None:
    return get_owned(session, Account, "account_id", account_id, household_id)


def list_accounts(session: Session, household_id: int, owner_member_id: int | None = None) -> list[Account]:
    statement = select(Account).where(Account.household_id == household_id)
    if owner_member_id is not None:
        statement = statement.where(Account.owner_member_id == owner_member_id)
    return list(session.exec(statement).all())


def get_category(session: Session, household_id: int, category_id: int) -> Category | None:
    return get_owned(session, Category, "category_id", category_id, household_id)


def list_categories(session: Session, household_id: int, category_type: str | None = None, active_only: bool = False) -> list[Category]:
    statement = select(Category).where(Category.household_id == household_id)
    if category_type is not None:
        statement = statement.where(Category.category_type == category_type)
    if active_only:
        statement = statement.where(Category.is_active.is_(True))
    return list(session.exec(statement).all())


def get_income_source(session: Session, household_id: int, source_id: int) -> IncomeSource | None:
    return get_owned(session, IncomeSource, "income_source_id", source_id, household_id)


def list_income_sources(session: Session, household_id: int) -> list[IncomeSource]:
    return list_owned(session, IncomeSource, household_id)


def get_budget(session: Session, household_id: int, budget_id: int) -> Budget | None:
    return get_owned(session, Budget, "budget_id", budget_id, household_id)


def list_budgets(session: Session, household_id: int) -> list[Budget]:
    return list_owned(session, Budget, household_id)


def get_bill(session: Session, household_id: int, bill_id: int) -> Bill | None:
    return get_owned(session, Bill, "bill_id", bill_id, household_id)


def list_bills(session: Session, household_id: int) -> list[Bill]:
    return list_owned(session, Bill, household_id)


def get_savings_goal(session: Session, household_id: int, goal_id: int) -> SavingsGoal | None:
    return get_owned(session, SavingsGoal, "goal_id", goal_id, household_id)


def list_savings_goals(session: Session, household_id: int) -> list[SavingsGoal]:
    return list_owned(session, SavingsGoal, household_id)


def count_active_admins(session: Session, household_id: int) -> int:
    statement = select(Member.member_id).where(Member.household_id == household_id, Member.role == "Admin", Member.is_active.is_(True))
    return len(session.exec(statement).all())


def has_active_bill_for_category(session: Session, household_id: int, category_id: int) -> bool:
    statement = select(Bill.bill_id).where(Bill.household_id == household_id, Bill.category_id == category_id, Bill.is_active.is_(True))
    return session.exec(statement).first() is not None

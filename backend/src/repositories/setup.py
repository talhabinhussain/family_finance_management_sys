from sqlmodel import Session, select

from src.models.tables import (
    Account,
    Bill,
    Budget,
    Category,
    IncomeSource,
    Member,
    SavingsGoal,
)


def get_member(session: Session, member_id: int) -> Member | None:
    return session.get(Member, member_id)


def get_account(session: Session, account_id: int) -> Account | None:
    return session.get(Account, account_id)


def get_category(session: Session, category_id: int) -> Category | None:
    return session.get(Category, category_id)


def get_income_source(session: Session, source_id: int) -> IncomeSource | None:
    return session.get(IncomeSource, source_id)


def get_budget(session: Session, budget_id: int) -> Budget | None:
    return session.get(Budget, budget_id)


def get_bill(session: Session, bill_id: int) -> Bill | None:
    return session.get(Bill, bill_id)


def get_savings_goal(session: Session, goal_id: int) -> SavingsGoal | None:
    return session.get(SavingsGoal, goal_id)


def list_categories(
    session: Session,
    category_type: str | None = None,
    active_only: bool = False,
) -> list[Category]:
    statement = select(Category)
    if category_type is not None:
        statement = statement.where(Category.category_type == category_type)
    if active_only:
        statement = statement.where(Category.is_active.is_(True))
    return list(session.exec(statement).all())


def has_active_bill_for_category(session: Session, category_id: int) -> bool:
    statement = select(Bill.bill_id).where(
        Bill.category_id == category_id,
        Bill.is_active.is_(True),
    )
    return session.exec(statement).first() is not None

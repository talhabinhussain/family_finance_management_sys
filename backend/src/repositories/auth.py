from sqlmodel import Session, select

from src.models.tables import Household, Member, UserAccount


def get_login_row(session: Session, email: str) -> tuple[UserAccount, Member, Household] | None:
    statement = (
        select(UserAccount, Member, Household)
        .join(Member, Member.member_id == UserAccount.member_id)
        .join(Household, Household.household_id == Member.household_id)
        .where(UserAccount.email == email)
    )
    return session.exec(statement).first()


def get_auth_row(session: Session, user_id: int) -> tuple[UserAccount, Member, Household] | None:
    statement = (
        select(UserAccount, Member, Household)
        .join(Member, Member.member_id == UserAccount.member_id)
        .join(Household, Household.household_id == Member.household_id)
        .where(UserAccount.user_id == user_id)
    )
    return session.exec(statement).first()

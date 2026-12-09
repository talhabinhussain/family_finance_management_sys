from sqlalchemy.exc import IntegrityError
from sqlmodel import Session

from src.auth.context import AuthContext
from src.auth.security import create_access_token, hash_password, verify_dummy, verify_password
from src.models.schemas import AuthUser, LoginRequest, SignupRequest, TokenResponse
from src.models.tables import Category, CategoryType, Household, IncomeSource, Member, MemberRole, UserAccount
from src.repositories.auth import get_auth_row, get_login_row
from src.repositories.crud import create
from src.services.errors import ConflictError, UnauthorizedError

DEFAULT_EXPENSE_CATEGORIES = ("Food", "Utilities", "Rent", "Transport", "Education", "Medical", "Entertainment")
DEFAULT_INCOME_CATEGORIES = ("Salary", "Freelancing", "Business")
DEFAULT_INCOME_SOURCES = ("Employer", "Client", "Family Business")


def _context(user: UserAccount, member: Member, household: Household) -> AuthContext:
    return AuthContext(
        user_id=user.user_id,
        member_id=member.member_id,
        household_id=member.household_id,
        household_name=household.name,
        full_name=member.full_name,
        email=user.email,
        role=member.role,
    )


def signup(session: Session, data: SignupRequest) -> AuthContext:
    password_hash = hash_password(data.password.get_secret_value())
    household = create(
        session,
        Household(name=(data.household_name or f"{data.full_name} Household")[:100]),
    )
    member = create(
        session,
        Member(
            household_id=household.household_id,
            full_name=data.full_name,
            role=MemberRole.ADMIN.value,
        ),
    )
    try:
        user = create(
            session,
            UserAccount(
                member_id=member.member_id,
                email=str(data.email),
                password_hash=password_hash,
            ),
        )
    except IntegrityError as exc:
        raise ConflictError("An account with this email already exists") from exc

    for category_name in DEFAULT_EXPENSE_CATEGORIES:
        create(
            session,
            Category(
                household_id=household.household_id,
                category_name=category_name,
                category_type=CategoryType.EXPENSE.value,
            ),
        )
    for category_name in DEFAULT_INCOME_CATEGORIES:
        create(
            session,
            Category(
                household_id=household.household_id,
                category_name=category_name,
                category_type=CategoryType.INCOME.value,
            ),
        )
    for source_name in DEFAULT_INCOME_SOURCES:
        create(
            session,
            IncomeSource(household_id=household.household_id, source_name=source_name),
        )
    return _context(user, member, household)


def login(session: Session, email: str, password: str) -> AuthContext:
    row = get_login_row(session, email)
    if row is None:
        verify_dummy()
        raise UnauthorizedError("Invalid email or password")
    user, member, household = row
    if not verify_password(password, user.password_hash) or not member.is_active:
        raise UnauthorizedError("Invalid email or password")
    return _context(user, member, household)


def load_context(session: Session, user_id: int) -> AuthContext | None:
    row = get_auth_row(session, user_id)
    if row is None:
        return None
    user, member, household = row
    if not member.is_active:
        return None
    return _context(user, member, household)


def token_response(context: AuthContext) -> TokenResponse:
    token, expires_in = create_access_token(context.user_id)
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=AuthUser.model_validate(context.__dict__),
    )

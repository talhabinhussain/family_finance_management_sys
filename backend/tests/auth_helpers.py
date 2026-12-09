from src.auth.context import AuthContext
from src.auth.security import hash_password
from src.models.tables import Member
from tests.db_helpers import make_user_account


def admin_ctx(household_id: int = 1, member_id: int = 0) -> AuthContext:
    return AuthContext(
        user_id=0,
        member_id=member_id,
        household_id=household_id,
        household_name="Khan Household",
        full_name="Test Admin",
        email="admin@test",
        role="Admin",
    )


def signup(client, email: str, password: str = "Password@123", full_name: str = "Signup User"):
    return client.post(
        "/auth/signup",
        json={"email": email, "password": password, "full_name": full_name},
    )


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def make_login(session, *, household_id: int = 1, role: str = "Admin", email: str, password: str) -> int:
    member = Member(household_id=household_id, full_name="Auth Test User", role=role)
    session.add(member)
    session.flush()
    return make_user_account(
        session,
        member_id=member.member_id,
        email=email,
        password_hash=hash_password(password),
    )

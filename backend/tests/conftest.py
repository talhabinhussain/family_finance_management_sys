import os
from pathlib import Path

import pytest
from fastapi import Depends
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
os.environ.setdefault("JWT_SECRET", "test-only-secret-key-at-least-32-characters")

def _norm(url: str | None) -> str:
    return (url or "").replace("postgresql+psycopg://", "postgresql://", 1)


_test_url = os.getenv("TEST_DATABASE_URL")
if not _test_url:
    pytest.exit("TEST_DATABASE_URL is required; tests never use DATABASE_URL", returncode=2)
if _norm(_test_url) == _norm(os.getenv("DATABASE_URL")):
    pytest.exit("TEST_DATABASE_URL must not equal DATABASE_URL", returncode=2)

os.environ["DATABASE_URL"] = _test_url


@pytest.fixture(scope="session", autouse=True)
def migrated_database():
    os.environ["ALLOW_DB_RESET"] = "true"
    from src.database.migrate import run

    run(reset=True, url=_test_url)
    yield


@pytest.fixture(autouse=True)
def clean_db(migrated_database):
    from sqlalchemy import text
    from src.database.db import engine

    with engine.connect() as connection:
        connection.execute(
            text(
                """
                TRUNCATE household, member, user_account, account, category, income_source, bill,
                         savings_goal, budget, income, expense, bill_payment, savings_contribution
                RESTART IDENTITY CASCADE;
                INSERT INTO household (household_id, name) VALUES (1, 'Khan Household');
                SELECT setval(pg_get_serial_sequence('household', 'household_id'), 1, true);
                """
            )
        )
        connection.commit()
    yield


@pytest.fixture
def session(migrated_database):
    from sqlmodel import Session
    from src.database.db import engine

    session = Session(engine)
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(session):
    from fastapi.testclient import TestClient
    from main import app
    from src.database.db import get_session
    from src.auth.context import AuthContext
    from src.auth.dependencies import bearer_scheme, get_auth_context
    from src.auth.security import decode_access_token
    from src.services import auth as auth_service

    app.dependency_overrides[get_session] = lambda: session
    # Test-only fallback Admin of household 1 for unauthenticated legacy tests.
    # Real auth, RBAC, and household isolation are verified in test_auth.py,
    # test_rbac.py, and test_isolation.py.
    def test_context(credentials=Depends(bearer_scheme)):
        if credentials is not None:
            user_id = decode_access_token(credentials.credentials)
            context = auth_service.load_context(session, user_id) if user_id is not None else None
            if context is not None:
                return context
            from fastapi import HTTPException, status
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated", headers={"WWW-Authenticate": "Bearer"})
        return AuthContext(user_id=0, member_id=0, household_id=1, household_name="Khan Household", full_name="Test Admin", email="admin@test", role="Admin")
    app.dependency_overrides[get_auth_context] = test_context
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def anon_client(session):
    from fastapi.testclient import TestClient
    from main import app
    from src.database.db import get_session

    app.dependency_overrides[get_session] = lambda: session
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


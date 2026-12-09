import os
from pathlib import Path

import pytest
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")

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

    app.dependency_overrides[get_session] = lambda: session
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


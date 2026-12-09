import importlib
from datetime import UTC, datetime, timedelta

import jwt
from sqlalchemy import text

from src.auth.security import JWT_ALGORITHM, JWT_SECRET
from src.models.schemas import SignupRequest
from tests.auth_helpers import auth_headers, signup


def test_signup_creates_auth_context_and_defaults(client, session):
    response = signup(client, "  New@Example.COM ", full_name="New User")

    assert response.status_code == 201
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == "new@example.com"
    assert body["user"]["role"] == "Admin"
    assert "password_hash" not in body

    counts = session.exec(
        text(
            """
            SELECT
                (SELECT count(*) FROM household WHERE household_id > 1),
                (SELECT count(*) FROM category WHERE household_id > 1 AND category_type = 'Expense'),
                (SELECT count(*) FROM category WHERE household_id > 1 AND category_type = 'Income'),
                (SELECT count(*) FROM income_source WHERE household_id > 1)
            """
        )
    ).one()
    assert tuple(counts) == (1, 7, 3, 3)
    stored = session.exec(text("SELECT password_hash FROM user_account WHERE email = 'new@example.com'")).one()
    assert stored[0].startswith("$argon2id$")
    assert "Password@123" not in stored[0]


def test_signup_rejects_client_controlled_fields_and_invalid_values(client):
    assert signup(client, "valid@example.com", password="short").status_code == 422
    assert client.post(
        "/auth/signup",
        json={
            "email": "valid@example.com",
            "password": "Password@123",
            "full_name": "Valid User",
            "role": "Dependent",
        },
    ).status_code == 422
    assert client.post(
        "/auth/signup",
        json={
            "email": "valid@example.com",
            "password": "Password@123",
            "full_name": "Valid User",
            "household_id": 1,
        },
    ).status_code == 422


def test_duplicate_email_is_case_insensitive_and_rolls_back(client, session):
    assert signup(client, "duplicate@example.com").status_code == 201
    before = session.exec(text("SELECT count(*) FROM household")).one()[0]

    response = signup(client, "  DUPLICATE@EXAMPLE.COM ")

    assert response.status_code == 409
    assert response.json()["detail"] == "An account with this email already exists"
    assert session.exec(text("SELECT count(*) FROM household")).one()[0] == before


def test_login_and_me_normalize_email_and_reload_role(client, session):
    signup_response = signup(client, "login@example.com", password="Password@123")
    token = signup_response.json()["access_token"]
    me = client.get("/auth/me", headers=auth_headers(token))
    assert me.status_code == 200
    assert me.json()["email"] == "login@example.com"

    logged_in = client.post(
        "/auth/login",
        json={"email": "  LOGIN@EXAMPLE.COM ", "password": "Password@123"},
    )
    assert logged_in.status_code == 200

    user_id = me.json()["user_id"]
    session.exec(text("UPDATE member SET role = 'Dependent' WHERE member_id = (SELECT member_id FROM user_account WHERE user_id = :user_id)"), {"user_id": user_id})
    session.commit()
    refreshed = client.get("/auth/me", headers=auth_headers(token))
    assert refreshed.json()["role"] == "Dependent"


def test_login_failures_are_generic_and_challenged(client, session):
    signup(client, "known@example.com", password="Password@123")
    session.exec(text("UPDATE member SET is_active = false WHERE member_id = (SELECT member_id FROM user_account WHERE email = 'known@example.com')"))
    session.commit()

    responses = [
        client.post("/auth/login", json={"email": "known@example.com", "password": "wrong"}),
        client.post("/auth/login", json={"email": "unknown@example.com", "password": "wrong"}),
        client.post("/auth/login", json={"email": "known@example.com", "password": "Password@123"}),
    ]
    assert {response.status_code for response in responses} == {401}
    assert {response.json()["detail"] for response in responses} == {"Invalid email or password"}
    assert all(response.headers["www-authenticate"] == "Bearer" for response in responses)


def test_me_rejects_invalid_tokens(client):
    now = datetime.now(UTC)
    tokens = [
        "garbage",
        jwt.encode({"sub": "1", "iat": now - timedelta(hours=2), "exp": now - timedelta(hours=1)}, JWT_SECRET, algorithm=JWT_ALGORITHM),
        jwt.encode({"sub": "1", "iat": now, "exp": now + timedelta(hours=1)}, "wrong-secret-key-that-is-long-enough", algorithm=JWT_ALGORITHM),
        jwt.encode({"sub": "1", "iat": now, "exp": now + timedelta(hours=1)}, "", algorithm="none"),
        jwt.encode({"sub": "1", "iat": now}, JWT_SECRET, algorithm=JWT_ALGORITHM),
    ]
    for token in tokens:
        response = client.get("/auth/me", headers=auth_headers(token))
        assert response.status_code == 401
        assert response.headers["www-authenticate"] == "Bearer"
    missing = client.get("/auth/me")
    assert missing.status_code == 401
    assert missing.headers["www-authenticate"] == "Bearer"


def test_me_rejects_deleted_user_account(client, session):
    response = signup(client, "deleted@example.com")
    token = response.json()["access_token"]
    session.exec(text("DELETE FROM user_account WHERE email = 'deleted@example.com'"))
    session.commit()
    assert client.get("/auth/me", headers=auth_headers(token)).status_code == 401


def test_seeded_demo_password_logs_in(client, session):
    from src.database.migrate import run

    run(reset=True, seed=True, url=session.get_bind().url.render_as_string(hide_password=False))
    response = client.post("/auth/login", json={"email": "ayesha@example.com", "password": "Demo@12345"})
    assert response.status_code == 200
    assert response.json()["user"]["role"] == "Admin"
    assert response.json()["user"]["household_id"] == 1


def test_short_or_missing_jwt_secret_fails_import(monkeypatch):
    import src.auth.security as security

    import os

    original = os.environ.get("JWT_SECRET")
    try:
        for value in ("short", None):
            if value is None:
                monkeypatch.delenv("JWT_SECRET", raising=False)
            else:
                monkeypatch.setenv("JWT_SECRET", value)
            try:
                importlib.reload(security)
            except RuntimeError:
                continue
            raise AssertionError("invalid JWT_SECRET was accepted")
    finally:
        monkeypatch.setenv("JWT_SECRET", original or "test-only-secret-key-at-least-32-characters")
        importlib.reload(security)


def test_password_is_not_exposed_in_request_repr_or_response(client):
    request = SignupRequest(full_name="Private User", email="private@example.com", password="Password@123")
    assert "Password@123" not in repr(request)
    response = signup(client, "private@example.com", password="Password@123")
    assert "Password@123" not in response.text

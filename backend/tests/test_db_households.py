import os
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path

import psycopg
import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from src.database.migrate import SCHEMA_DIR, run
from tests.db_helpers import (
    make_account,
    make_bill,
    make_bill_payment,
    make_budget,
    make_category,
    make_expense,
    make_household,
    make_income,
    make_income_source,
    make_member,
    make_savings_contribution,
    make_savings_goal,
    make_user_account,
)


def test_t22_household_scoped_names(session):
    h1 = 1
    h2 = make_household(session, name="Ali Household")
    m1 = make_member(session, household_id=h1, full_name="H1 Member")
    m2 = make_member(session, household_id=h2, full_name="H2 Member")

    c1 = make_category(session, household_id=h1, category_name="Groceries", category_type="Expense")
    c2 = make_category(session, household_id=h2, category_name="Groceries", category_type="Expense")
    make_account(session, household_id=h1, account_name="Main Bank", owner_member_id=m1)
    make_account(session, household_id=h2, account_name="Main Bank", owner_member_id=m2)
    make_income_source(session, household_id=h1, source_name="Employer")
    make_income_source(session, household_id=h2, source_name="Employer")
    make_bill(session, household_id=h1, bill_name="Electricity", category_id=c1)
    make_bill(session, household_id=h2, bill_name="Electricity", category_id=c2)
    make_savings_goal(session, household_id=h1, goal_name="Emergency", created_by_member_id=m1)
    make_savings_goal(session, household_id=h2, goal_name="Emergency", created_by_member_id=m2)
    make_budget(session, household_id=h1, category_id=c1, budget_month=date(2026, 9, 1))
    make_budget(session, household_id=h2, category_id=c2, budget_month=date(2026, 9, 1))
    session.commit()

    # Case-insensitive and whitespace-trimmed category duplicates within same household fail
    for dup_name in ("Groceries", "groceries", "  GROCERIES  "):
        with pytest.raises(IntegrityError):
            make_category(session, household_id=h1, category_name=dup_name, category_type="Expense")
        session.rollback()

    for fn in (
        lambda: make_account(session, household_id=h1, account_name="Main Bank"),
        lambda: make_income_source(session, household_id=h1, source_name="Employer"),
        lambda: make_bill(session, household_id=h1, bill_name="Electricity", category_id=c1),
        lambda: make_savings_goal(session, household_id=h1, goal_name="Emergency", created_by_member_id=m1),
        lambda: make_budget(session, household_id=h1, category_id=c1, budget_month=date(2026, 9, 1)),
    ):
        with pytest.raises(IntegrityError):
            fn()
        session.rollback()


def test_t23_composite_ownership(session):
    h1 = 1
    h2 = make_household(session, name="Second Household")
    m1 = make_member(session, household_id=h1, full_name="H1 Member")
    m2 = make_member(session, household_id=h2, full_name="H2 Member")
    c1 = make_category(session, household_id=h1, category_name="Utilities", category_type="Expense")
    c2 = make_category(session, household_id=h2, category_name="Utilities", category_type="Expense")

    # Same-household references (and nullable account owner) succeed
    make_account(session, household_id=h1, account_name="H1 Owned", owner_member_id=m1)
    make_account(session, household_id=h1, account_name="H1 Shared", owner_member_id=None)
    make_bill(session, household_id=h1, bill_name="H1 Water", category_id=c1)
    make_budget(session, household_id=h1, category_id=c1, budget_month=date(2026, 10, 1))
    make_savings_goal(session, household_id=h1, goal_name="H1 Goal", created_by_member_id=m1)
    session.commit()

    # Cross-household references fail for all four composite FKs
    for fn in (
        lambda: make_account(session, household_id=h1, account_name="Cross Owner", owner_member_id=m2),
        lambda: make_bill(session, household_id=h1, bill_name="Cross Bill", category_id=c2),
        lambda: make_budget(session, household_id=h1, category_id=c2, budget_month=date(2026, 11, 1)),
        lambda: make_savings_goal(session, household_id=h1, goal_name="Cross Goal", created_by_member_id=m2),
    ):
        with pytest.raises(IntegrityError):
            fn()
        session.rollback()


def test_t24_global_login_email(session):
    h2 = make_household(session, name="Second Household")
    m1 = make_member(session, household_id=1, full_name="H1 User")
    m2 = make_member(session, household_id=h2, full_name="H2 User")
    make_user_account(session, member_id=m1, email="shared@example.com")
    session.commit()

    with pytest.raises(IntegrityError):
        make_user_account(session, member_id=m2, email="shared@example.com")
    session.rollback()

    with pytest.raises(IntegrityError):
        make_user_account(session, member_id=m2, email="Upper@example.com")
    session.rollback()

    with pytest.raises(IntegrityError):
        make_user_account(session, member_id=m2, email="not-an-email")
    session.rollback()


def test_t25_member_without_login(session):
    member_id = make_member(session, household_id=1, full_name="Dependent Child", role="Dependent")
    session.commit()

    count = session.execute(
        text("SELECT COUNT(*) FROM user_account WHERE member_id = :id"),
        {"id": member_id},
    ).scalar_one()
    assert count == 0


def test_t26_one_login_per_member(session):
    member_id = make_member(session, household_id=1, full_name="Single Login")
    make_user_account(session, member_id=member_id, email="first@example.com")
    session.commit()

    with pytest.raises(IntegrityError):
        make_user_account(session, member_id=member_id, email="second@example.com")
    session.rollback()


def test_t27_user_account_requires_member(session):
    with pytest.raises(IntegrityError):
        make_user_account(session, member_id=999999, email="ghost@example.com")
    session.rollback()

    member_id = make_member(session, household_id=1, full_name="Protected Member")
    make_user_account(session, member_id=member_id, email="protected@example.com")
    session.commit()

    with pytest.raises(IntegrityError):
        session.execute(text("DELETE FROM member WHERE member_id = :id"), {"id": member_id})
        session.commit()
    session.rollback()


def test_t28_credential_migration():
    test_url = os.environ["TEST_DATABASE_URL"].replace("postgresql+psycopg://", "postgresql://", 1)
    schema_files = sorted(SCHEMA_DIR.glob("*.sql"))
    pre_008_files = [path for path in schema_files if path.name < "008_"]
    migration_008 = SCHEMA_DIR / "008_households.sql"
    assert migration_008 in schema_files

    try:
        with psycopg.connect(test_url) as conn:
            with conn.cursor() as cur:
                cur.execute("DROP SCHEMA public CASCADE; CREATE SCHEMA public;")
                cur.execute(
                    """
                    CREATE TABLE schema_migrations (
                        filename TEXT PRIMARY KEY,
                        applied_at TIMESTAMPTZ NOT NULL
                    )
                    """
                )
                for path in pre_008_files:
                    cur.execute(path.read_text(encoding="utf-8"))
                    cur.execute(
                        "INSERT INTO schema_migrations (filename, applied_at) VALUES (%s, %s)",
                        (path.name, datetime.now(UTC)),
                    )

                cur.execute(
                    """
                    INSERT INTO member (full_name, email, password_hash, role)
                    VALUES
                        ('Ayesha Khan', 'ayesha@example.com', 'hash_ayesha', 'Admin'),
                        ('Bilal Khan', 'bilal@example.com', 'hash_bilal', 'Earning Member'),
                        ('Hamza Khan', 'hamza@example.com', 'hash_hamza', 'Dependent')
                    RETURNING member_id, email, password_hash
                    """
                )
                pre_rows = cur.fetchall()
                cur.execute(
                    """
                    INSERT INTO account (account_name, account_type, owner_member_id, opening_balance, balance)
                    VALUES ('Legacy Bank', 'Bank', %s, 100.00, 100.00)
                    """,
                    (pre_rows[0][0],),
                )
                cur.execute(
                    """
                    INSERT INTO category (category_name, category_type)
                    VALUES ('Legacy Food', 'Expense')
                    """
                )
            conn.commit()

        with psycopg.connect(test_url) as conn:
            with conn.cursor() as cur:
                cur.execute(migration_008.read_text(encoding="utf-8"))
                cur.execute(
                    "INSERT INTO schema_migrations (filename, applied_at) VALUES (%s, %s)",
                    (migration_008.name, datetime.now(UTC)),
                )
            conn.commit()

        with psycopg.connect(test_url) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT member_id, email, password_hash FROM user_account ORDER BY member_id")
                migrated_rows = cur.fetchall()
                assert len(migrated_rows) == len(pre_rows)
                assert migrated_rows == sorted(pre_rows, key=lambda row: row[0])

                cur.execute(
                    """
                    SELECT column_name
                    FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'member'
                    """
                )
                member_cols = {row[0] for row in cur.fetchall()}
                assert "email" not in member_cols
                assert "password_hash" not in member_cols
                assert "household_id" in member_cols

                cur.execute("SELECT household_id, name FROM household")
                assert cur.fetchall() == [(1, "Khan Household")]

                cur.execute("SELECT last_value, is_called FROM household_household_id_seq")
                assert cur.fetchone() == (1, True)

                for table in ("member", "account", "category"):
                    cur.execute(f"SELECT DISTINCT household_id FROM {table}")
                    assert cur.fetchall() == [(1,)]
    finally:
        os.environ["ALLOW_DB_RESET"] = "true"
        run(reset=True, url=os.environ["TEST_DATABASE_URL"])


def test_t29_view_isolation(session):
    h1 = 1
    h2 = make_household(session, name="Household Two")

    m1 = make_member(session, household_id=h1, full_name="H1 Member")
    m2 = make_member(session, household_id=h2, full_name="H2 Member")

    a1 = make_account(session, household_id=h1, account_name="H1 Bank", owner_member_id=m1, opening_balance=Decimal("1000"), balance=Decimal("1150"))
    a2 = make_account(session, household_id=h2, account_name="H2 Bank", owner_member_id=m2, opening_balance=Decimal("500"), balance=Decimal("540"))

    c1_inc = make_category(session, household_id=h1, category_name="Salary", category_type="Income")
    c1_exp = make_category(session, household_id=h1, category_name="Utilities", category_type="Expense")
    c2_inc = make_category(session, household_id=h2, category_name="Salary", category_type="Income")
    c2_exp = make_category(session, household_id=h2, category_name="Utilities", category_type="Expense")

    s1 = make_income_source(session, household_id=h1, source_name="Employer")
    s2 = make_income_source(session, household_id=h2, source_name="Employer")

    b1 = make_bill(session, household_id=h1, bill_name="H1 Electric", due_date=date(2026, 9, 15), category_id=c1_exp)
    b2 = make_bill(session, household_id=h2, bill_name="H2 Electric", due_date=date(2026, 9, 15), category_id=c2_exp)

    g1 = make_savings_goal(session, household_id=h1, goal_name="H1 Goal", created_by_member_id=m1)
    g2 = make_savings_goal(session, household_id=h2, goal_name="H2 Goal", created_by_member_id=m2)

    make_income(session, member_id=m1, account_id=a1, category_id=c1_inc, income_source_id=s1, amount=Decimal("300"), transaction_date=date(2026, 9, 5))
    exp1 = make_expense(session, member_id=m1, account_id=a1, category_id=c1_exp, amount=Decimal("100"), transaction_date=date(2026, 9, 10))
    make_bill_payment(session, bill_id=b1, expense_id=exp1, period_month=date(2026, 9, 1))
    make_savings_contribution(session, goal_id=g1, member_id=m1, account_id=a1, amount=Decimal("50"), contribution_date=date(2026, 9, 20))

    make_income(session, member_id=m2, account_id=a2, category_id=c2_inc, income_source_id=s2, amount=Decimal("90"), transaction_date=date(2026, 9, 5))
    make_expense(session, member_id=m2, account_id=a2, category_id=c2_exp, amount=Decimal("40"), transaction_date=date(2026, 9, 10))
    make_savings_contribution(session, goal_id=g2, member_id=m2, account_id=a2, amount=Decimal("10"), contribution_date=date(2026, 9, 20))
    session.commit()

    monthly_h1 = session.execute(
        text("SELECT total_income, total_expense, total_savings, net_amount FROM v_monthly_income_vs_expense WHERE household_id = :h"),
        {"h": h1},
    ).one()
    monthly_h2 = session.execute(
        text("SELECT total_income, total_expense, total_savings, net_amount FROM v_monthly_income_vs_expense WHERE household_id = :h"),
        {"h": h2},
    ).one()
    assert monthly_h1 == (Decimal("300.00"), Decimal("100.00"), Decimal("50.00"), Decimal("200.00"))
    assert monthly_h2 == (Decimal("90.00"), Decimal("40.00"), Decimal("10.00"), Decimal("50.00"))

    bills_h1 = session.execute(
        text("SELECT DISTINCT bill_name FROM v_bill_schedule WHERE household_id = :h"),
        {"h": h1},
    ).scalars().all()
    bills_h2 = session.execute(
        text("SELECT DISTINCT bill_name FROM v_bill_schedule WHERE household_id = :h"),
        {"h": h2},
    ).scalars().all()
    assert bills_h1 == ["H1 Electric"]
    assert bills_h2 == ["H2 Electric"]

    recon_h1 = session.execute(
        text("SELECT account_name, is_reconciled FROM v_account_reconciliation WHERE household_id = :h"),
        {"h": h1},
    ).all()
    recon_h2 = session.execute(
        text("SELECT account_name, is_reconciled FROM v_account_reconciliation WHERE household_id = :h"),
        {"h": h2},
    ).all()
    assert recon_h1 == [("H1 Bank", True)]
    assert recon_h2 == [("H2 Bank", True)]


def test_t30_required_ownership_and_restrict_delete(session):
    member_id = make_member(session, household_id=1)
    category_id = make_category(session, household_id=1)
    session.commit()

    null_inserts = [
        ("INSERT INTO member (household_id, full_name, role) VALUES (NULL, 'No Household', 'Admin')", {}),
        ("INSERT INTO account (household_id, account_name, account_type) VALUES (NULL, 'No Household Acc', 'Cash')", {}),
        ("INSERT INTO category (household_id, category_name, category_type) VALUES (NULL, 'No Household Cat', 'Expense')", {}),
        ("INSERT INTO income_source (household_id, source_name) VALUES (NULL, 'No Household Src')", {}),
        ("INSERT INTO bill (household_id, bill_name, amount_due, due_date, recurrence, category_id) VALUES (NULL, 'No Household Bill', 10, '2026-09-01', 'One-time', :cat)", {"cat": category_id}),
        ("INSERT INTO savings_goal (household_id, goal_name, target_amount, created_by_member_id) VALUES (NULL, 'No Household Goal', 100, :mem)", {"mem": member_id}),
        ("INSERT INTO budget (household_id, category_id, budget_month, limit_amount) VALUES (NULL, :cat, '2026-09-01', 100)", {"cat": category_id}),
    ]
    for sql_stmt, params in null_inserts:
        with pytest.raises(IntegrityError):
            session.execute(text(sql_stmt), params)
        session.rollback()

    with pytest.raises(IntegrityError):
        session.execute(text("DELETE FROM household WHERE household_id = 1"))
        session.commit()
    session.rollback()

    cols = session.execute(
        text(
            """
            SELECT c.table_name, c.is_nullable
            FROM information_schema.columns c
            JOIN information_schema.tables t
              ON t.table_schema = c.table_schema AND t.table_name = c.table_name
            WHERE c.table_schema = 'public'
              AND t.table_type = 'BASE TABLE'
              AND c.column_name = 'household_id'
            ORDER BY c.table_name
            """
        )
    ).all()
    assert cols == [
        ("account", "NO"),
        ("bill", "NO"),
        ("budget", "NO"),
        ("category", "NO"),
        ("household", "NO"),
        ("income_source", "NO"),
        ("member", "NO"),
        ("savings_goal", "NO"),
    ]


def test_t31_member_activation(session):
    active_id = make_member(session, household_id=1, full_name="Active User")
    inactive_id = make_member(session, household_id=1, full_name="Inactive User", is_active=False)
    make_user_account(session, member_id=inactive_id, email="inactive@example.com")
    session.commit()

    rows = session.execute(
        text("SELECT member_id, is_active FROM member WHERE member_id IN (:a, :b) ORDER BY member_id"),
        {"a": active_id, "b": inactive_id},
    ).all()
    assert rows == [(active_id, True), (inactive_id, False)]

    ua_cols = session.execute(
        text(
            """
            SELECT column_name
            FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'user_account'
            """
        )
    ).scalars().all()
    assert "is_active" not in ua_cols

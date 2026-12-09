import os
from datetime import date

from sqlalchemy import text
from sqlmodel import Session

from src.database.migrate import run
from src.database.db import engine
from src.repositories.reports import run_report


def test_t21_seeded_database_is_reconciled_and_complete():
    test_url = os.environ["TEST_DATABASE_URL"]
    run(reset=True, seed=True, url=test_url)

    with Session(engine) as session:
        counts = {
            table: session.execute(text(f"SELECT count(*) FROM {table}")).scalar_one()
            for table in (
                "household", "member", "user_account", "account", "category", "income_source",
                "income", "expense", "budget", "bill", "bill_payment", "savings_goal",
                "savings_contribution",
            )
        }
        assert counts == {
            "household": 1,
            "member": 4,
            "user_account": 4,
            "account": 3,
            "category": 8,
            "income_source": 3,
            "income": 3,
            "expense": 6,
            "budget": 3,
            "bill": 3,
            "bill_payment": 3,
            "savings_goal": 2,
            "savings_contribution": 3,
        }

        assert session.execute(
            text("SELECT count(*) FROM v_account_reconciliation WHERE NOT is_reconciled")
        ).scalar_one() == 0

        for view_name in ("v_account_reconciliation", "v_bill_schedule", "v_monthly_income_vs_expense"):
            household_ids = session.execute(
                text(f"SELECT DISTINCT household_id FROM {view_name}")
            ).scalars().all()
            assert household_ids == [1]

        assert session.execute(text("SELECT count(*) FROM v_account_reconciliation")).scalar_one() == 3
        assert session.execute(text("SELECT count(*) FROM v_monthly_income_vs_expense")).scalar_one() == 3

        overdue = run_report(session, "overdue_bills", {"household_id": 1, "as_of": date.today()})
        upcoming = run_report(session, "upcoming_bills", {"household_id": 1, "as_of": date.today(), "days_ahead": None})
        budgets = run_report(session, "budget_vs_actual", {"household_id": 1, "start_month": None, "end_month": None})

        assert overdue
        assert upcoming
        assert sum(row["status"] == "Near limit" for row in budgets) == 1
        assert sum(row["status"] == "Over budget" for row in budgets) == 1

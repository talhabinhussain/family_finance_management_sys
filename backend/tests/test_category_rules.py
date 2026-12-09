from datetime import date
from decimal import Decimal

import pytest

from src.models.schemas import (
    AccountCreate,
    BillCreate,
    CategoryCreate,
    CategoryUpdate,
    ExpenseCreate,
    MemberCreate,
)
from src.models.tables import CategoryType, Recurrence
from src.services import setup, transactions
from src.services.errors import ConflictError, ServiceError
from src.services.unit_of_work import execute
from tests.auth_helpers import admin_ctx


def _member(session):
    return execute(
        session,
        lambda: setup.create_member(
            session,
            admin_ctx(),
            MemberCreate(
                full_name="Category Tester",
                role="Admin",
            ),
        ),
    )


def _account(session, member_id: int):
    return execute(
        session,
        lambda: setup.create_account(
            session,
            admin_ctx(),
            AccountCreate(
                account_name="Category Account",
                account_type="Cash",
                owner_member_id=member_id,
                opening_balance=Decimal("500.00"),
            ),
        ),
    )


def _expense_category(session, name: str = "Food"):
    return execute(
        session,
        lambda: setup.create_category(
            session, admin_ctx(), CategoryCreate(category_name=name, category_type="Expense")
        ),
    )


def test_create_category_defaults_active(session):
    category = _expense_category(session)
    assert category.is_active is True


def test_list_categories_filters_type_and_active(session):
    ctx = admin_ctx()
    food = _expense_category(session, "Food")
    transport = _expense_category(session, "Transport")
    execute(
        session,
        lambda: setup.create_category(
            session, ctx, CategoryCreate(category_name="Salary", category_type="Income")
        ),
    )
    execute(
        session,
        lambda: setup.update_category(
            session, ctx, transport.category_id, CategoryUpdate(is_active=False)
        ),
    )

    expense_all = setup.list_categories(session, ctx, category_type=CategoryType.EXPENSE, active_only=False)
    expense_active = setup.list_categories(
        session, ctx, category_type=CategoryType.EXPENSE, active_only=True
    )
    income_only = setup.list_categories(session, ctx, category_type=CategoryType.INCOME)

    assert {c.category_name for c in expense_all} == {"Food", "Transport"}
    assert {c.category_name for c in expense_active} == {"Food"}
    assert {c.category_name for c in income_only} == {"Salary"}
    assert food.is_active is True


def test_duplicate_category_name_conflicts(session):
    _expense_category(session, "Groceries")
    with pytest.raises(ConflictError, match="already exists"):
        execute(
            session,
            lambda: setup.create_category(
                session, admin_ctx(), CategoryCreate(category_name="groceries", category_type="Expense")
            ),
        )


def test_rename_category(session):
    category = _expense_category(session, "Food")
    updated = execute(
        session,
        lambda: setup.update_category(
            session, admin_ctx(), category.category_id, CategoryUpdate(category_name="Groceries")
        ),
    )
    assert updated.category_name == "Groceries"
    assert updated.is_active is True


def test_deactivate_and_reactivate_category(session):
    ctx = admin_ctx()
    category = _expense_category(session, "Transport")
    deactivated = execute(
        session,
        lambda: setup.update_category(
            session, ctx, category.category_id, CategoryUpdate(is_active=False)
        ),
    )
    assert deactivated.is_active is False
    reactivated = execute(
        session,
        lambda: setup.update_category(
            session, ctx, category.category_id, CategoryUpdate(is_active=True)
        ),
    )
    assert reactivated.is_active is True


def test_deactivate_blocked_when_active_bill_uses_category(session):
    ctx = admin_ctx()
    category = _expense_category(session, "Utilities")
    execute(
        session,
        lambda: setup.create_bill(
            session,
            ctx,
            BillCreate(
                bill_name="Electricity",
                amount_due=Decimal("100.00"),
                due_date=date(2026, 12, 1),
                recurrence=Recurrence.MONTHLY,
                category_id=category.category_id,
            ),
        ),
    )
    with pytest.raises(ConflictError, match="active bill"):
        execute(
            session,
            lambda: setup.update_category(
                session, ctx, category.category_id, CategoryUpdate(is_active=False)
            ),
        )


def test_expense_rejected_for_inactive_category(session):
    ctx = admin_ctx()
    member = _member(session)
    account = _account(session, member.member_id)
    category = _expense_category(session, "Snacks")
    execute(
        session,
        lambda: setup.update_category(
            session, ctx, category.category_id, CategoryUpdate(is_active=False)
        ),
    )
    with pytest.raises(ServiceError, match="inactive"):
        execute(
            session,
            lambda: transactions.create_expense(
                session,
                ctx,
                ExpenseCreate(
                    member_id=member.member_id,
                    account_id=account.account_id,
                    category_id=category.category_id,
                    amount=Decimal("10.00"),
                    transaction_date=date(2026, 11, 1),
                ),
            ),
        )

from datetime import date
from decimal import Decimal
from sqlmodel import Session
from src.auth.context import AuthContext
from src.repositories.reports import run_report
from src.services.errors import ValidationError

def _range(start, end):
    if start is not None and end is not None and start > end: raise ValidationError("start_month must be before or equal to end_month")
def _params(ctx, values): return {**values, "household_id": ctx.household_id}
def get_budget_vs_actual(session: Session, ctx: AuthContext, start_month=None, end_month=None): _range(start_month, end_month); return run_report(session, "budget_vs_actual", _params(ctx, {"start_month": start_month, "end_month": end_month}))
def get_member_spending(session: Session, ctx: AuthContext, member_id=None, start_month=None, end_month=None, min_total: Decimal | None = None):
    _range(start_month, end_month)
    if min_total is not None and min_total < 0: raise ValidationError("min_total must be non-negative")
    return run_report(session, "member_spending", _params(ctx, {"member_id": member_id, "start_month": start_month, "end_month": end_month, "min_total": min_total}))
def get_category_spending(session, ctx, start_month=None, end_month=None): _range(start_month, end_month); return run_report(session, "category_spending", _params(ctx, {"start_month": start_month, "end_month": end_month}))
def get_overdue_bills(session, ctx, as_of=None): return run_report(session, "overdue_bills", _params(ctx, {"as_of": as_of or date.today()}))
def get_upcoming_bills(session, ctx, as_of=None, days_ahead=30):
    if days_ahead is not None and days_ahead < 0: raise ValidationError("days_ahead must be non-negative")
    return run_report(session, "upcoming_bills", _params(ctx, {"as_of": as_of or date.today(), "days_ahead": days_ahead if days_ahead is not None else 30}))
def get_savings_progress(session, ctx): return run_report(session, "savings_progress", _params(ctx, {}))
def get_monthly_income_vs_expense(session, ctx, start_month=None, end_month=None): _range(start_month, end_month); return run_report(session, "monthly_income_vs_expense", _params(ctx, {"start_month": start_month, "end_month": end_month}))
def get_account_balances(session, ctx): return run_report(session, "account_balances", _params(ctx, {}))

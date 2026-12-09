from datetime import date
from decimal import Decimal
from fastapi import APIRouter, Depends, Query
from sqlmodel import Session
from src.auth.context import AuthContext
from src.auth.dependencies import ADMIN_OR_EARNER, ANY_ROLE
from src.database.db import get_session
from src.models.schemas import AccountBalanceRow, BillDueRow, BudgetVsActualRow, CategorySpendingRow, MemberSpendingRow, MonthlyIncomeExpenseRow, SavingsProgressRow
from src.routers.common import service_error
from src.services import reports
from src.services.errors import ServiceError
router = APIRouter(prefix="/reports", tags=["reports"])
def _call(fn):
    try: return fn()
    except ServiceError as exc: raise service_error(exc) from exc
@router.get("/budget-vs-actual", response_model=list[BudgetVsActualRow])
def budget_vs_actual(start_month: date | None = None, end_month: date | None = None, ctx: AuthContext = Depends(ADMIN_OR_EARNER), session: Session = Depends(get_session)): return _call(lambda: reports.get_budget_vs_actual(session, ctx, start_month, end_month))
@router.get("/member-spending", response_model=list[MemberSpendingRow])
def member_spending(member_id: int | None = Query(None, gt=0), start_month: date | None = None, end_month: date | None = None, min_total: Decimal | None = Query(None, ge=0), ctx: AuthContext = Depends(ADMIN_OR_EARNER), session: Session = Depends(get_session)): return _call(lambda: reports.get_member_spending(session, ctx, member_id, start_month, end_month, min_total))
@router.get("/category-spending", response_model=list[CategorySpendingRow])
def category_spending(start_month: date | None = None, end_month: date | None = None, ctx: AuthContext = Depends(ADMIN_OR_EARNER), session: Session = Depends(get_session)): return _call(lambda: reports.get_category_spending(session, ctx, start_month, end_month))
@router.get("/overdue-bills", response_model=list[BillDueRow])
def overdue_bills(as_of: date | None = None, ctx: AuthContext = Depends(ADMIN_OR_EARNER), session: Session = Depends(get_session)): return _call(lambda: reports.get_overdue_bills(session, ctx, as_of))
@router.get("/upcoming-bills", response_model=list[BillDueRow])
def upcoming_bills(as_of: date | None = None, days_ahead: int | None = Query(30, ge=0), ctx: AuthContext = Depends(ADMIN_OR_EARNER), session: Session = Depends(get_session)): return _call(lambda: reports.get_upcoming_bills(session, ctx, as_of, days_ahead))
@router.get("/savings-progress", response_model=list[SavingsProgressRow])
def savings_progress(ctx: AuthContext = Depends(ANY_ROLE), session: Session = Depends(get_session)): return _call(lambda: reports.get_savings_progress(session, ctx))
@router.get("/monthly-income-vs-expense", response_model=list[MonthlyIncomeExpenseRow])
def monthly_income_vs_expense(start_month: date | None = None, end_month: date | None = None, ctx: AuthContext = Depends(ADMIN_OR_EARNER), session: Session = Depends(get_session)): return _call(lambda: reports.get_monthly_income_vs_expense(session, ctx, start_month, end_month))
@router.get("/account-balances", response_model=list[AccountBalanceRow])
def account_balances(ctx: AuthContext = Depends(ADMIN_OR_EARNER), session: Session = Depends(get_session)): return _call(lambda: reports.get_account_balances(session, ctx))

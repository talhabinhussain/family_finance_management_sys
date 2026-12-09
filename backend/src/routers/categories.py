from fastapi import APIRouter, Depends, Path, Query, status
from sqlmodel import Session
from src.auth.context import AuthContext
from src.auth.dependencies import ADMIN_ONLY, ANY_ROLE
from src.database.db import get_session
from src.models.schemas import CategoryCreate, CategoryRead, CategoryUpdate
from src.models.tables import CategoryType
from src.routers.common import service_error
from src.services import setup
from src.services.errors import ServiceError
from src.services.unit_of_work import execute
router = APIRouter(prefix="/categories", tags=["categories"])
def _write(session, operation):
    try: return execute(session, operation)
    except ServiceError as exc: session.rollback(); raise service_error(exc) from exc
@router.post("", response_model=CategoryRead, status_code=status.HTTP_201_CREATED)
def create_category(data: CategoryCreate, ctx: AuthContext = Depends(ADMIN_ONLY), session: Session = Depends(get_session)): return _write(session, lambda: setup.create_category(session, ctx, data))
@router.get("", response_model=list[CategoryRead])
def list_categories(category_type: CategoryType | None = None, active_only: bool = False, ctx: AuthContext = Depends(ANY_ROLE), session: Session = Depends(get_session)): return setup.list_categories(session, ctx, category_type, active_only)
@router.get("/{category_id}", response_model=CategoryRead)
def get_category(category_id: int = Path(..., gt=0), ctx: AuthContext = Depends(ANY_ROLE), session: Session = Depends(get_session)):
    try: return setup.get_category(session, ctx, category_id)
    except ServiceError as exc: raise service_error(exc) from exc
@router.patch("/{category_id}", response_model=CategoryRead)
def update_category(data: CategoryUpdate, category_id: int = Path(..., gt=0), ctx: AuthContext = Depends(ADMIN_ONLY), session: Session = Depends(get_session)): return _write(session, lambda: setup.update_category(session, ctx, category_id, data))
@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(category_id: int = Path(..., gt=0), ctx: AuthContext = Depends(ADMIN_ONLY), session: Session = Depends(get_session)): _write(session, lambda: setup.delete_category(session, ctx, category_id))

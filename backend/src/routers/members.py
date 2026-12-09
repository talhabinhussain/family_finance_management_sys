from fastapi import APIRouter, Depends, Path, status
from sqlmodel import Session
from src.auth.context import AuthContext
from src.auth.dependencies import ADMIN_ONLY, ANY_ROLE
from src.database.db import get_session
from src.models.schemas import MemberCreate, MemberLoginCreate, MemberLoginRead, MemberRead, MemberUpdate
from src.routers.common import service_error
from src.services import setup
from src.services.errors import ServiceError
from src.services.unit_of_work import execute

router = APIRouter(prefix="/members", tags=["members"])
def _write(session, operation):
    try: return execute(session, operation)
    except ServiceError as exc: session.rollback(); raise service_error(exc) from exc
@router.post("", response_model=MemberRead, status_code=status.HTTP_201_CREATED)
def create_member(data: MemberCreate, ctx: AuthContext = Depends(ADMIN_ONLY), session: Session = Depends(get_session)): return _write(session, lambda: setup.create_member(session, ctx, data))
@router.get("", response_model=list[MemberRead])
def list_members(ctx: AuthContext = Depends(ANY_ROLE), session: Session = Depends(get_session)): return setup.list_members(session, ctx)
@router.get("/{member_id}", response_model=MemberRead)
def get_member(member_id: int = Path(..., gt=0), ctx: AuthContext = Depends(ANY_ROLE), session: Session = Depends(get_session)):
    try: return setup.get_member(session, ctx, member_id)
    except ServiceError as exc: raise service_error(exc) from exc
@router.patch("/{member_id}", response_model=MemberRead)
def update_member(data: MemberUpdate, member_id: int = Path(..., gt=0), ctx: AuthContext = Depends(ADMIN_ONLY), session: Session = Depends(get_session)): return _write(session, lambda: setup.update_member(session, ctx, member_id, data))
@router.post("/{member_id}/account", response_model=MemberLoginRead, status_code=status.HTTP_201_CREATED)
def create_member_account(data: MemberLoginCreate, member_id: int = Path(..., gt=0), ctx: AuthContext = Depends(ADMIN_ONLY), session: Session = Depends(get_session)): return _write(session, lambda: setup.create_member_login(session, ctx, member_id, data))

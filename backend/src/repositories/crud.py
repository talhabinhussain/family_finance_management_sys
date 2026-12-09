from typing import TypeVar

from sqlmodel import Session, SQLModel, select

ModelT = TypeVar("ModelT", bound=SQLModel)


def create(session: Session, item: ModelT) -> ModelT:
    session.add(item)
    session.flush()
    session.refresh(item)
    return item


def list_owned(session: Session, model: type[ModelT], household_id: int) -> list[ModelT]:
    return list(session.exec(select(model).where(model.household_id == household_id)).all())


def get_owned(session: Session, model: type[ModelT], pk_name: str, item_id: int, household_id: int) -> ModelT | None:
    return session.exec(
        select(model).where(getattr(model, pk_name) == item_id, model.household_id == household_id)
    ).first()


def update(session: Session, item: ModelT, values: dict) -> ModelT:
    for key, value in values.items():
        setattr(item, key, value)
    session.add(item)
    session.flush()
    session.refresh(item)
    return item


def delete(session: Session, item: ModelT) -> None:
    session.delete(item)
    session.flush()


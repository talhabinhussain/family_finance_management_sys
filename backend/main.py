import os

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.routers import accounts, auth, categories, members, reports, setup, transactions
from src.auth.dependencies import get_auth_context


app = FastAPI(title="Family Finance Management System", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

protected = [Depends(get_auth_context)]
app.include_router(members.router, dependencies=protected)
app.include_router(accounts.router, dependencies=protected)
app.include_router(categories.router, dependencies=protected)
app.include_router(setup.router, dependencies=protected)
app.include_router(transactions.router, dependencies=protected)
app.include_router(reports.router, dependencies=protected)
app.include_router(auth.router)


@app.get("/health")
def get_health():
    return {"status": "Server is Running"}



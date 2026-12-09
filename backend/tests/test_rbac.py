from src.auth.context import AuthContext
from src.auth.dependencies import get_auth_context


def test_dependent_cannot_access_admin_report(client):
    from main import app

    dependent = AuthContext(
        user_id=2, member_id=2, household_id=1, household_name="Khan Household",
        full_name="Dependent", email="dependent@test", role="Dependent",
    )
    app.dependency_overrides[get_auth_context] = lambda: dependent
    try:
        assert client.get("/reports/budget-vs-actual").status_code == 403
        assert client.get("/bills").status_code == 403
    finally:
        app.dependency_overrides.pop(get_auth_context, None)

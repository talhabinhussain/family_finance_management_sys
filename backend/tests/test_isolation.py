import re

def test_reports_are_household_parameterized():
    from pathlib import Path

    report_dir = Path(__file__).parents[1] / "sql" / "reports"
    for report in report_dir.glob("*.sql"):
        assert ":household_id" in report.read_text(encoding="utf-8"), report.name


def test_unauthenticated_routes_reject_protected_paths(anon_client):
    from main import app

    app.openapi()
    public = {"/health", "/auth/signup", "/auth/login", "/docs", "/openapi.json", "/redoc", "/docs/oauth2-redirect"}
    for path, operations in app.openapi()["paths"].items():
        if path in public:
            continue
        request_path = re.sub(r"\{[^}]+\}", "1", path)
        for method in operations:
            response = getattr(anon_client, method)(request_path, json={}) if method in {"post", "patch", "put"} else getattr(anon_client, method)(request_path)
            assert response.status_code == 401, f"{method.upper()} {path}: {response.status_code}"

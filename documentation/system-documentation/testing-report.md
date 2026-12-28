# Testing Report

Date: 2026-12-27

## Executed checks

| Check | Result |
|---|---|
| Python backend syntax compilation | Passed |
| FastAPI server startup | Passed |
| Swagger `/docs` reachable | Passed |
| Public store bootstrap through MySQL | Passed |
| Customer login and JWT issuance | Passed |
| Customer protected `/api/users/me` with valid JWT | Passed |
| Missing token `/api/auth/me` | Passed (401) |
| Customer token used for admin bootstrap | Passed (403) |
| Administrator login and JWT issuance | Passed |
| Frontend served through XAMPP Apache | Passed |
| MySQL listener on port 3306 | Passed |

The MySQL service was started through XAMPP and returned live catalog and account data.

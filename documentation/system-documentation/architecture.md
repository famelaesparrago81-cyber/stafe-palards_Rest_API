# System Architecture

```text
Browser (existing HTML/CSS/JavaScript)
        |
        | Fetch API + JWT bearer token
        v
FastAPI backend (Python)
        |
        | SQLAlchemy ORM
        v
MySQL / phpMyAdmin
```

The frontend remains served by XAMPP Apache as PHP pages. `frontend/js/shared.js` sends existing action payloads to `http://127.0.0.1:8000/api/store/{action}` and `/api/admin/{action}`. FastAPI validates authentication and role permissions, then performs SQLAlchemy database operations against the `stafe_palards` MySQL database.

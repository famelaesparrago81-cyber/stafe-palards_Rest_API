# Sta.fe Palards FastAPI Backend

## Requirements

- Python 3.10+
- XAMPP Apache and MySQL
- Existing `stafe_palards` or a database created from `mysql/database.sql`

## Setup

From the project directory, double-click `start-fastapi.bat`. It checks the health endpoint and avoids starting a second server if FastAPI is already running. If MySQL is stopped, it starts the XAMPP MySQL launcher and waits up to 30 seconds for port 3306. Keep the XAMPP MySQL window open while using the app.

For manual startup, run the following only when port 8000 is not already in use:

```powershell
cd C:\xampp\htdocs\stafe-palards_Rest_API\backend
py -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

If you see `[WinError 10013]`, check `http://127.0.0.1:8000/api/health`. If it responds, the backend is already running; do not launch another copy. Otherwise, check whether another process is using port 8000.

Open:

- Frontend: `http://localhost/stafe-palards_Rest_API/`
- Swagger: `http://127.0.0.1:8000/docs`
- API: `http://127.0.0.1:8000`

Copy the project-root `.env.example` to `backend/.env` and set `DATABASE_URL` if MySQL credentials differ. Set a strong `JWT_SECRET` before demonstration use.

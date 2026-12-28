# Sta.fe Palards — FastAPI Integration

The existing PHP, CSS, Bootstrap and JavaScript frontend is preserved. Frontend API calls are routed from `frontend/js/shared.js` to the FastAPI backend at `http://127.0.0.1:8000` using JWT bearer tokens.

## Run

1. The default database is `stafe_palards`. Copy the project-root `.env.example` to `backend/.env` and edit `DATABASE_URL` if your MySQL credentials or database name differ.
2. Double-click `start-project.bat`. It starts XAMPP MySQL, Apache, and FastAPI as needed, then opens the browser after the database health check succeeds. Keep the service windows open while using the app.

To start FastAPI manually instead, open PowerShell and run:

```powershell
Set-Location "C:\xampp\htdocs\stafe-palards_Rest_API"
.\start-fastapi.bat
```

The helper starts MySQL through XAMPP if it is stopped, waits for port 3306, reuses FastAPI if it is already healthy, and gives a clear message if port 8000 is occupied by a stale server. If you start FastAPI manually, start MySQL in XAMPP first and keep its window open.

3. Run only one FastAPI server on port 8000. If startup reports `[WinError 10013]`, check `http://127.0.0.1:8000/api/health`; a healthy response means FastAPI is already running.

4. For a fresh install only, import `mysql/database.sql` in phpMyAdmin. This script drops and recreates `stafe_palards`; do not import it into a database containing data you want to keep. The current MySQL database has already been created and should not be re-imported.

## Main API areas

- `POST /api/store/{action}`
- `POST /api/admin/{action}`
- `GET /api/auth/me`
- `GET /api/users/me`
- Swagger documentation: `http://127.0.0.1:8000/docs`

The compatibility routes preserve the original frontend action names. JWT is stored locally and attached to protected requests.

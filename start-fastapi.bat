@echo off
setlocal
cd /d "%~dp0backend"

where py >nul 2>nul
if not errorlevel 1 (
    py -3 -m uvicorn app.main:app --host 127.0.0.1 --port 8000
) else (
    where python >nul 2>nul
    if errorlevel 1 (
        echo Python was not found. Install Python 3 and the packages in backend\requirements.txt.
        pause
        exit /b 1
    )
    python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
)

if errorlevel 1 (
    echo FastAPI did not start. Check MySQL, DATABASE_URL, and backend dependencies.
    pause
    exit /b 1
)

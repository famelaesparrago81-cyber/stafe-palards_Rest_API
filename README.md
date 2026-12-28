# stafe-palards_Rest_API

## Sta.fe Palards Store

Existing PHP storefront and admin panel, FastAPI REST API, and MySQL database.
The application is served by XAMPP Apache; it is not a Node.js project.

## Project layout

```text
.
├── frontend/
│   ├── admin.php                # Admin UI implementation
│   ├── index.php                # Customer UI implementation
│   ├── assets/
│   │   ├── fonts/
│   │   ├── icons/
│   │   ├── images/              # Existing catalog and UI images
│   │   ├── media/
│   │   └── vendor/              # Local Bootstrap assets
│   ├── components/              # Reserved for reusable view components
│   ├── css/
│   ├── js/
│   └── pages/                   # PHP view fragments
├── backend/
│   ├── app/                     # FastAPI app, auth, models, schemas, DB
│   ├── requirements.txt
│   └── .env.example
├── api/                         # Retained legacy PHP API endpoints
├── mysql/
│   ├── database.sql             # Canonical schema + demo-data import
│   ├── database/
│   ├── migrations/
│   ├── seeds/
│   └── sql/
├── documentation/
│   ├── api-documentation/
│   ├── installation-guide/
│   ├── project-overview/
│   ├── screenshots/
│   ├── system-documentation/
│   └── user-manual/
├── uploads/
│   ├── documents/
│   ├── profiles/
│   ├── products/
│   └── ...                      # Existing uploads retain their current paths
├── tests/
│   ├── backend/
│   ├── frontend/
│   └── integration/             # No test suite existed
├── config/                       # Reserved for shared configuration
├── scripts/                      # Reserved for utility scripts
├── index.php                     # Compatibility entrypoint for Apache
├── admin.php                     # Compatibility entrypoint for Apache
├── start-fastapi.bat
├── start-project.bat
├── start-project.ps1
├── .env.example
└── .gitignore
```

The root PHP entrypoints keep the existing XAMPP URLs intact. The root
`.htaccess` maps legacy `images/...` URLs to `frontend/assets/images/`;
database image values and uploaded-file URLs therefore remain compatible.
`api/` and `uploads/` remain at the web root because their existing routes and
stored file paths depend on those locations. Existing uploaded files remain
in place; the subfolders are ready for future use and do not alter current
database image references.

The nested `stafe-palards/` folder is a legacy copy, not part of the active
project. It is left untouched and excluded from this repository to avoid
tracking a duplicate application.

## Requirements

- XAMPP with Apache, PHP, and MySQL/MariaDB
- Python 3.10 or newer
- Packages listed in `backend/requirements.txt`

## Install and run

1. Keep this folder under `C:\xampp\htdocs\stafe-palards_Rest_API`.
2. In XAMPP, start Apache and MySQL.
3. If this is a fresh setup, copy `.env.example` to `backend/.env` and set
   database credentials and a strong `JWT_SECRET`. Do not replace an existing
   `backend/.env`.
4. Install backend packages from this folder:

   ```powershell
   py -m pip install -r backend/requirements.txt
   ```

5. For a new database only, import `mysql/database.sql` in phpMyAdmin. It
   drops and recreates `stafe_palards`, including demo data. Do not import it
   over a database containing records you need to keep.
6. Double-click `start-project.bat` to start/check the services and open the
   storefront. Alternatively, start FastAPI with `start-fastapi.bat` after
   MySQL is running.

URLs:

- Storefront: <http://localhost/stafe-palards_Rest_API/>
- Admin: <http://localhost/stafe-palards_Rest_API/admin.php>
- FastAPI Swagger: <http://127.0.0.1:8000/docs>
- FastAPI health: <http://127.0.0.1:8000/api/health>

Open the site through Apache, not by opening PHP files directly or using
Live Server. Uploaded files require write permission on `uploads/`.

## Configuration and data safety

- Copy `.env.example` to `backend/.env`; never commit `.env`.
- `api/config.php` is used only by the retained legacy PHP API.
- Back up the MySQL database and `uploads/` before restoring or importing.
- The canonical SQL dump recreates the database; it is not a migration for a
  live database.

## Documentation

- [Installation and launch notes](documentation/installation-guide/FASTAPI.md)
- [API endpoints](documentation/api-documentation/api-endpoints.md)
- [System architecture](documentation/system-documentation/architecture.md)
- [User manual](documentation/user-manual/README.txt)

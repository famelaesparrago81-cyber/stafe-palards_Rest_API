Sta.fe Palards Store - Online Ordering System
PHP customer and admin pages + FastAPI REST API + MySQL database
Built with PHP 8, HTML, CSS, Bootstrap 5, JavaScript, Python FastAPI and MySQL (XAMPP).

=====================================================================
 HOW TO RUN (XAMPP)
=====================================================================
 1. Install XAMPP (https://www.apachefriends.org). It includes Apache,
    PHP and MySQL (MariaDB).
 2. Keep this folder under XAMPP's htdocs folder.
 3. Open the XAMPP Control Panel and click START on Apache and MySQL.
 4. Double-click start-project.bat. It starts MySQL, Apache, and FastAPI
    as needed, then opens the store after MySQL connectivity is confirmed.
    Alternatively start FastAPI with start-fastapi.bat.
 5. Open the store in your browser:
        Customer store:  http://localhost/stafe-palards_Rest_API/
        Admin panel:     http://localhost/stafe-palards_Rest_API/admin.php
        API docs:        http://127.0.0.1:8000/docs

 The default MySQL database is "stafe_palards". The existing database is
 already configured; do not import database.sql over it. For a fresh install
 only, import mysql/database.sql in phpMyAdmin. It drops and recreates the
 database, so importing it deletes existing data.

 Do NOT open index.php by double-clicking or with VS Code Live Server.
 PHP pages require Apache at http://localhost/; the FastAPI API runs on port 8000.

 If your MySQL has a password or uses another port, edit
 copy .env.example to backend/.env and edit
 DATABASE_URL. Edit api/config.php only if using the legacy PHP endpoints.

=====================================================================
 ACCOUNTS
=====================================================================
 Customer:  demo_customer / alem1234
 Admin:     admin / admin1234
 These are local-only demo credentials; change them before deployment.
 Passwords are stored as secure hashes (password_hash), never as plain text.
 The customer store has NO link to the admin panel.

=====================================================================
 WHO LOGGED IN?  (login_logs table)
=====================================================================
 Every admin and customer login, failed login, and logout is saved
 with the date/time, IP address and browser.
   - In the admin panel:  Login Logs  (filter Admin / Customers / Failed)
   - In phpMyAdmin:       stafe_palards > login_logs
                          or run:  SELECT * FROM v_login_history;

=====================================================================
 DATABASE TABLES
=====================================================================
 admins            admin accounts
 customers         customer accounts (from Create an Account)
 login_logs        login / failed login / logout history
 categories        Shop by Category
 products          products, price, picture, stock, listing status, popular
 payment_methods   Cash on Delivery, GCash, Bank, Pay at Store (on/off)
 settings          delivery_fee, announcement, banner
 cart_items        each customer's cart
 orders            orders (+ order_items: what was bought, at what price)
 receipts          receipts (+ receipt_items)
 v_login_history   easy-to-read view of login_logs

=====================================================================
 WHAT THE ADMIN CAN DO
=====================================================================
 Dashboard   - total sales, orders, customers, logins today
 Products    - add / edit / delete, upload photo, price, category and stock;
               stock is reduced when orders are marked Delivered
 Inventory   - view every product's current stock and in-stock status
 Categories  - add / edit / delete / reorder, upload picture
 Orders      - view, change status, delete
               ("Delivered" also marks the receipt as Paid)
 Receipts    - mark Paid / Unpaid, view, delete
 Customers   - edit info, reset password, view orders, delete
 Login Logs  - see who logged in, failed logins and logouts
 Settings    - delivery fee, announcement, home banner,
               payment methods on/off, admin username/password
  Backup & Restore - download and restore a JSON backup of database records;
                     copy the uploads/ folder separately to keep uploaded images

 Changes appear in the customer store within a few seconds
 (the pages check the database automatically).

=====================================================================
 FOLDERS
=====================================================================
 index.php        customer screens (PHP page includes)
 admin.php        admin panel screens
 backend/        FastAPI REST API and MySQL data access
 mysql/database.sql  MySQL tables + demo data (fresh installs only)
 api/config.php   MySQL settings for the legacy PHP API endpoints
 api/db.php       shared PHP API code
 api/store.php    legacy customer API
 api/admin.php    legacy admin API
 uploads/         pictures uploaded by the admin (must be writable)
 frontend/pages/  customer page parts included by index.php
 frontend/css/    style.css (design) + admin.css (admin extras)
 frontend/js/     icons, helpers, connection to the API
 frontend/assets/images/ your photos + the store logo
 frontend/assets/vendor/ Bootstrap 5 (local copy)

=====================================================================
 TROUBLESHOOTING
=====================================================================
 "Store is not connected" / "Cannot connect to the MySQL database"
    -> MySQL is not started in XAMPP, or database.sql was not imported,
       or backend/.env has the wrong password/port.
 "The server is not running PHP"
    -> You opened the file directly or with Live Server.
       Use http://localhost/stafe-palards_Rest_API/ instead.
 Cannot save pictures
    -> Make sure the "uploads" folder exists and is writable.
 Start fresh
    -> Import mysql/database.sql again (this deletes all data and
       restores the demo data).

<?php declare(strict_types=1); ?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<title>Admin · Sta.fe Palards Store</title>
<link rel="icon" href="images/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gloock&family=Inter:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="frontend/assets/vendor/bootstrap.min.css">
<link rel="stylesheet" href="frontend/css/style.css">
<link rel="stylesheet" href="frontend/css/admin.css?v=print-slip-20261216">
</head>
<body class="admin">

<!-- ============ ADMIN LOGIN ============ -->
<section id="view-login" class="auth-screen" hidden>
  <div class="auth-bg"></div>
  <div class="container-xl auth-wrap">
    <div class="row align-items-center g-4 g-lg-5">
      <div class="col-lg-6 login-brand">
        <img src="images/logo.png" alt="Sta.fe Palards Store logo" class="login-logo">
        <h1 class="login-name">Sta.fe&nbsp; Palards</h1>
        <p class="login-sub">Store Admin Panel</p>
        <p class="login-tag">Manage your products,<br>orders and customers.</p>
      </div>
      <div class="col-lg-6">
        <div class="auth-card login-card">
          <h2 class="auth-title">Admin Login</h2>
          <p class="auth-lead">For store staff only. Log in to manage what customers see in the store.</p>
          <form id="adminLoginForm" novalidate>
            <div class="icon-input">
              <i data-icon="user"></i>
              <input id="adUser" class="form-control" type="text" placeholder="Admin Username" autocomplete="username" aria-label="Admin Username" required>
            </div>
            <div class="icon-input">
              <i data-icon="lock"></i>
              <input id="adPass" class="form-control" type="password" placeholder="Password" autocomplete="current-password" aria-label="Password" required>
              <button type="button" class="eye-btn" data-toggle-pass="adPass" aria-label="Show password"><i data-icon="eye"></i></button>
            </div>
            <div id="adLoginError" class="form-error" hidden></div>
            <button class="btn-login" type="submit">Log In</button>
            <p class="demo-hint">Default admin: <b>admin</b> · password <b>admin1234</b> (change it in Settings)</p>
            <p class="demo-hint mt-2">Every login is recorded in the database.</p>
          </form>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ============ ADMIN SHELL ============ -->
<div id="appShell" class="app-shell" hidden>
  <aside class="offcanvas-lg offcanvas-start sidebar" tabindex="-1" id="sidebar" aria-label="Admin menu">
    <div class="sidebar-brand">
      <img src="images/logo.png" alt="Sta.fe Palards Store logo">
      <div><b>Sta.fe Palards</b><span>Admin Panel</span></div>
      <button type="button" class="btn-close d-lg-none ms-auto" data-bs-dismiss="offcanvas" data-bs-target="#sidebar" aria-label="Close menu"></button>
    </div>
    <nav class="side-nav">
      <a href="#dashboard" data-nav="dashboard"><i data-icon="chart"></i>Dashboard</a>
      <a href="#reports" data-nav="reports"><i data-icon="coins"></i>Reports</a>
      <a href="#products" data-nav="products"><i data-icon="bag"></i>Products</a>
      <a href="#inventory" data-nav="inventory"><i data-icon="package"></i>Inventory</a>
      <a href="#categories" data-nav="categories"><i data-icon="grid"></i>Categories</a>
      <a href="#orders" data-nav="orders"><i data-icon="clipboard"></i>Orders <span class="nav-count" id="navPending" hidden>0</span></a>
      <a href="#receipts" data-nav="receipts"><i data-icon="receipt"></i>Receipts</a>
      <a href="#customers" data-nav="customers"><i data-icon="users"></i>Customers</a>
      <a href="#logs" data-nav="logs"><i data-icon="shield"></i>Login Logs</a>
      <a href="#settings" data-nav="settings"><i data-icon="settings"></i>Settings</a>
      <a href="#backup" data-nav="backup"><i data-icon="refresh"></i>Backup &amp; Restore</a>
    </nav>
    <a href="index.php" target="_blank" rel="noopener" class="view-store"><i data-icon="external"></i>View Store</a>
  </aside>

  <div class="main">
    <header class="topbar">
      <button class="icon-btn d-lg-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebar" aria-controls="sidebar" aria-label="Open menu"><i data-icon="menu"></i></button>
      <form id="searchForm" class="search-box" role="search">
        <input id="searchInput" type="search" placeholder="Search.." aria-label="Search this page">
        <button type="submit" aria-label="Search"><i data-icon="search"></i></button>
      </form>
      <div class="dropdown">
        <button class="icon-btn bell" type="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Notifications">
          <i data-icon="bellFill"></i><span class="bell-dot" id="bellDot"></span>
        </button>
        <div class="dropdown-menu dropdown-menu-end notif-menu" id="notifMenu"></div>
      </div>
      <div class="dropdown">
        <button class="user-btn" type="button" data-bs-toggle="dropdown" aria-expanded="false">
          <span class="avatar-sm"><i data-icon="shield"></i></span>
          <span class="d-none d-sm-inline">Hi, <span id="hiName">Admin</span></span>
          <i data-icon="chevron"></i>
        </button>
        <ul class="dropdown-menu dropdown-menu-end">
          <li><a class="dropdown-item" href="index.php" target="_blank" rel="noopener"><i data-icon="external"></i> View Store</a></li>
          <li><a class="dropdown-item" href="#settings"><i data-icon="settings"></i> Settings</a></li>
          <li><button class="dropdown-item" type="button" data-print-slip><i data-icon="printer"></i> Print Orders Slip</button></li>
          <li><hr class="dropdown-divider"></li>
          <li><button class="dropdown-item" type="button" id="logoutBtn"><i data-icon="logout"></i> Log Out</button></li>
        </ul>
      </div>
    </header>

    <main class="content">
      <!-- DASHBOARD -->
      <section id="view-dashboard" class="view" hidden>
        <h1 class="page-title">Dashboard</h1>
        <p class="page-sub">Overview of your store today.</p>
        <div class="stat-grid" id="statGrid"></div>
        <div class="row g-4 mt-1">
          <div class="col-xl-7">
            <div class="box admin-box">
              <div class="box-head"><h3>Recent Orders</h3><a href="#orders" class="view-all">View All <i data-icon="arrowRight"></i></a></div>
              <div id="recentOrders"></div>
            </div>
          </div>
          <div class="col-xl-5">
            <div class="box admin-box">
              <div class="box-head"><h3>Orders by Status</h3></div>
              <div id="statusBars" class="status-bars"></div>
            </div>
          </div>
        </div>
        <div class="row g-4 mt-1">
          <div class="col-xl-7">
            <div class="box admin-box">
              <div class="box-head"><h3>Paid Sales · Last 6 Months</h3></div>
              <div id="salesChart" class="chart-frame"></div>
            </div>
          </div>
          <div class="col-xl-5">
            <div class="box admin-box">
              <div class="box-head">
                <h3>Top Products by Units Ordered</h3>
                <a href="#reports" class="view-all">Full Reports <i data-icon="arrowRight"></i></a>
              </div>
              <div id="productChart" class="chart-frame"></div>
            </div>
          </div>
        </div>
      </section>

      <!-- REPORTS -->
      <section id="view-reports" class="view" hidden>
        <div class="page-head d-flex flex-wrap justify-content-between align-items-start gap-3">
          <div>
            <h1 class="page-title">Reports</h1>
            <p class="page-sub">Review order activity and paid sales for a selected period.</p>
          </div>
          <button type="button" class="btn-dark-green sm" data-print-slip data-report-print-slip><i data-icon="printer"></i> Print Slip</button>
        </div>
        <div class="report-controls d-flex flex-wrap align-items-end gap-3 mb-4">
          <div>
            <label class="field-label m-0" for="reportRange">Report period</label>
            <select id="reportRange" class="form-select">
              <option value="all">All time</option>
              <option value="today">Today</option>
              <option value="month">This month</option>
              <option value="custom">Custom dates</option>
            </select>
          </div>
          <div id="reportCustomDates" class="d-flex flex-wrap align-items-end gap-3" hidden>
            <div>
              <label class="field-label m-0" for="reportFrom">From</label>
              <input id="reportFrom" type="date" class="form-control">
            </div>
            <div>
              <label class="field-label m-0" for="reportTo">To</label>
              <input id="reportTo" type="date" class="form-control">
            </div>
          </div>
        </div>
        <p id="reportRangeError" class="text-danger" role="alert" hidden></p>
        <div class="stat-grid" id="reportStats" aria-live="polite"></div>
        <div class="order-tabs" id="reportOrderTabs" role="tablist" aria-label="Filter report orders"></div>
        <div class="table-wrap"><table class="data-table admin-table">
          <thead><tr><th>Order #</th><th>Customer</th><th>Date</th><th class="num">Total</th><th>Payment</th><th>Status</th><th class="text-end">Actions</th></tr></thead>
          <tbody id="reportOrderRows"></tbody>
        </table></div>
      </section>

      <!-- PRODUCTS -->
      <section id="view-products" class="view" hidden>
        <div class="page-head d-flex flex-wrap justify-content-between align-items-start gap-3">
          <div>
            <h1 class="page-title">Products</h1>
            <p class="page-sub">Add, edit, track stock, hide or delete products customers can order.</p>
          </div>
          <div class="d-flex flex-wrap gap-2 align-items-center">
            <select id="adCatFilter" class="form-select cat-select" aria-label="Filter by category"></select>
            <button type="button" class="btn-dark-green sm" id="addProductBtn"><i data-icon="plus"></i> Add Product</button>
          </div>
        </div>
        <div class="table-wrap"><table class="data-table admin-table">
          <thead><tr><th>Product</th><th>Category</th><th class="num">Price</th><th class="num">Stock</th><th class="text-center">Listed</th><th class="text-center">Popular</th><th class="text-end">Actions</th></tr></thead>
          <tbody id="productRows"></tbody>
        </table></div>
      </section>

      <!-- INVENTORY -->
      <section id="view-inventory" class="view" hidden>
        <h1 class="page-title">Inventory</h1>
        <p class="page-sub">Set each product's stock quantity and save. Stock decreases when an order is marked Delivered.</p>
        <div class="table-wrap"><table class="data-table admin-table">
          <thead><tr><th>Product</th><th>Category</th><th>Quantity Available</th><th class="text-center">Status</th><th class="text-end">Action</th></tr></thead>
          <tbody id="inventoryRows"></tbody>
        </table></div>
      </section>

      <!-- CATEGORIES -->
      <section id="view-categories" class="view" hidden>
        <div class="page-head d-flex flex-wrap justify-content-between align-items-start gap-3">
          <div>
            <h1 class="page-title">Categories</h1>
            <p class="page-sub">These appear in "Shop by Category" on the customer home page.</p>
          </div>
          <button type="button" class="btn-dark-green sm" id="addCategoryBtn"><i data-icon="plus"></i> Add Category</button>
        </div>
        <div class="table-wrap"><table class="data-table admin-table">
          <thead><tr><th>Category</th><th class="num">Products</th><th class="text-center">Order</th><th class="text-end">Actions</th></tr></thead>
          <tbody id="categoryRows"></tbody>
        </table></div>
      </section>

      <!-- ORDERS -->
      <section id="view-orders" class="view" hidden>
        <h1 class="page-title">Orders</h1>
        <p class="page-sub">Update order status. Customers see the change in "My Orders" right away.</p>
        <div class="order-tabs" id="orderTabs" role="tablist"></div>
        <div class="table-wrap"><table class="data-table admin-table">
          <thead><tr><th>Order #</th><th>Customer</th><th>Date</th><th class="num">Total</th><th>Payment</th><th>Status</th><th class="text-end">Actions</th></tr></thead>
          <tbody id="orderRows"></tbody>
        </table></div>
      </section>

      <!-- RECEIPTS -->
      <section id="view-receipts" class="view" hidden>
        <h1 class="page-title">Receipts</h1>
        <p class="page-sub text-green">Mark receipts as paid once you receive the money.</p>
        <div class="table-wrap"><table class="data-table admin-table">
          <thead><tr><th>Receipt #</th><th>Order #</th><th>Customer</th><th>Date</th><th class="num">Total</th><th>Payment Method</th><th>Status</th><th class="text-end">Actions</th></tr></thead>
          <tbody id="receiptRows"></tbody>
        </table></div>
      </section>

      <!-- CUSTOMERS -->
      <section id="view-customers" class="view" hidden>
        <h1 class="page-title">Customers</h1>
        <p class="page-sub">People who created an account in the store.</p>
        <div class="table-wrap"><table class="data-table admin-table">
          <thead><tr><th>Name</th><th>Email / Username</th><th>Phone</th><th>Address</th><th class="num">Orders</th><th class="text-end">Actions</th></tr></thead>
          <tbody id="customerRows"></tbody>
        </table></div>
      </section>

      <!-- LOGIN LOGS -->
      <section id="view-logs" class="view" hidden>
        <div class="page-head d-flex flex-wrap justify-content-between align-items-start gap-3">
          <div>
            <h1 class="page-title">Login Logs</h1>
            <p class="page-sub">Every login, failed login and logout of admins and customers (saved in the <b>login_logs</b> table).</p>
          </div>
          <button type="button" class="btn-outline-green sm" id="clearLogsBtn"><i data-icon="trash"></i> Delete logs older than 30 days</button>
        </div>
        <div class="order-tabs" id="logTabs" role="tablist"></div>
        <div class="table-wrap"><table class="data-table admin-table">
          <thead><tr><th>Date &amp; Time</th><th>Who</th><th>Account</th><th>Event</th><th>IP Address</th><th>Device</th></tr></thead>
          <tbody id="logRows"></tbody>
        </table></div>
      </section>

      <!-- SETTINGS -->
      <section id="view-settings" class="view" hidden>
        <h1 class="page-title">Settings</h1>
        <p class="page-sub">Store options that customers see, and your admin account.</p>
        <div class="row g-4">
          <div class="col-xl-7">
            <form class="box admin-box" id="storeForm" novalidate>
              <div class="box-head"><h3>Store</h3></div>
              <div class="p-box d-grid gap-3">
                <div>
                  <label class="field-label" for="stFee">Delivery Fee (₱)</label>
                  <input id="stFee" type="number" min="0" step="0.01" class="form-control" required>
                  <p class="hint">"Pay at Store" orders have no delivery fee.</p>
                </div>
                <div>
                  <label class="field-label" for="stAnn">Store Announcement</label>
                  <textarea id="stAnn" class="form-control" rows="2" maxlength="160" placeholder="e.g. Fresh pandesal is baked every morning at 5:00 AM."></textarea>
                  <p class="hint">Shown in the customer's notifications bell. Leave empty to hide.</p>
                </div>
                <div>
                  <span class="field-label">Home Banner</span>
                  <div class="banner-edit">
                    <img id="stBannerPreview" src="images/banner.jpg" alt="Current home banner">
                    <div class="d-flex flex-wrap gap-2">
                      <label class="btn-outline-green sm file-btn"><i data-icon="upload"></i> Upload new banner<input id="stBannerFile" type="file" accept="image/*" hidden></label>
                      <button type="button" class="btn-outline-green sm" id="stBannerReset"><i data-icon="refresh"></i> Use original</button>
                    </div>
                  </div>
                </div>
                <div id="storeError" class="form-error m-0" hidden></div>
                <div><button type="submit" class="btn-dark-green sm"><i data-icon="check"></i> Save Store Settings</button></div>
              </div>
            </form>

            <div class="box admin-box mt-4">
              <div class="box-head"><h3>Payment Methods</h3></div>
              <div class="p-box">
                <p class="hint mt-0">Turn off a method to hide it from checkout. At least one must stay on.</p>
                <div id="paymentRows" class="d-grid gap-2"></div>
              </div>
            </div>
          </div>

          <div class="col-xl-5">
            <form class="box admin-box" id="adminAccForm" novalidate>
              <div class="box-head"><h3>Admin Account</h3></div>
              <div class="p-box d-grid gap-3">
                <div><label class="field-label" for="acUser">Username</label><input id="acUser" type="text" class="form-control" autocomplete="username" required></div>
                <div><label class="field-label" for="acCurrent">Current password</label><input id="acCurrent" type="password" class="form-control" autocomplete="current-password" required></div>
                <div><label class="field-label" for="acNew">New password <span class="hint d-inline">(leave empty to keep)</span></label><input id="acNew" type="password" class="form-control" autocomplete="new-password"></div>
                <div><label class="field-label" for="acNew2">Confirm new password</label><input id="acNew2" type="password" class="form-control" autocomplete="new-password"></div>
                <div id="adminAccError" class="form-error m-0" hidden></div>
                <div><button type="submit" class="btn-dark-green sm"><i data-icon="lock"></i> Update Account</button></div>
              </div>
            </form>

          </div>
        </div>
      </section>

      <!-- BACKUP & RESTORE -->
      <section id="view-backup" class="view" hidden>
        <h1 class="page-title">Backup &amp; Restore</h1>
        <p class="page-sub">Download a copy of your store records or restore them from a previous backup.</p>
        <div class="row g-4">
          <div class="col-xl-7">
            <div class="box admin-box">
              <div class="box-head"><h3>Create Backup</h3></div>
              <div class="p-box d-grid gap-3">
                <p class="m-0">Save a dated JSON file containing your store accounts, products, orders, receipts, settings, and login records. Keep the file somewhere safe outside this computer.</p>
                <div><button type="button" class="btn-dark-green sm" id="downloadBackupBtn"><i data-icon="download"></i> Download Backup</button></div>
              </div>
            </div>
            <div class="box admin-box danger-box mt-4">
              <div class="box-head"><h3>Restore Backup</h3></div>
              <div class="p-box d-grid gap-3">
                <p class="m-0">Restoring replaces all current database records, including admin accounts, with the contents of the selected backup. This cannot be undone.</p>
                <div>
                  <label class="field-label" for="backupFile">Backup file (.json)</label>
                  <input id="backupFile" type="file" class="form-control" accept=".json,application/json">
                </div>
                <div id="backupError" class="form-error m-0" hidden></div>
                <div><button type="button" class="btn-danger-green" id="restoreBackupBtn" disabled><i data-icon="refresh"></i> Restore Backup</button></div>
              </div>
            </div>
          </div>
          <div class="col-xl-5">
            <div class="box admin-box">
              <div class="box-head"><h3>Important</h3></div>
              <div class="p-box">
                <p class="m-0">Create backups regularly and before making major changes. A restore replaces current records and may sign you out if the backup contains a different admin account. Uploaded image files are stored separately and are not included in this database backup.</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>
</div>

<!-- ============ MODALS ============ -->
<div class="modal fade" id="productModal" tabindex="-1" aria-labelledby="productModalTitle">
  <div class="modal-dialog modal-dialog-centered modal-lg modal-dialog-scrollable"><div class="modal-content">
    <form id="productForm" novalidate>
      <div class="modal-header"><h5 class="modal-title" id="productModalTitle">Add Product</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
      <div class="modal-body">
        <div class="row g-3">
          <div class="col-md-5">
            <span class="field-label">Photo</span>
            <div class="img-drop" id="pImgPreview"><img alt="Product photo preview" hidden><span class="img-empty"><i data-icon="image"></i>No photo yet</span></div>
            <div class="d-flex flex-wrap gap-2 mt-2">
              <label class="btn-outline-green sm file-btn"><i data-icon="upload"></i> Upload photo<input id="pImgFile" type="file" accept="image/*" hidden></label>
              <button type="button" class="btn-outline-green sm" id="pImgClear">Remove</button>
            </div>
            <label class="form-check mt-3 mb-0"><input id="pCover" class="form-check-input" type="checkbox"> <span class="form-check-label">Fill the whole photo box (for photos, not packshots)</span></label>
          </div>
          <div class="col-md-7 d-grid gap-3 align-content-start">
            <div><label class="field-label" for="pName">Product Name *</label><input id="pName" type="text" class="form-control" maxlength="60" required></div>
            <div><label class="field-label" for="pDesc">Description</label><input id="pDesc" type="text" class="form-control" maxlength="120" placeholder="e.g. 1 liter bottle"></div>
            <div class="row g-3">
              <div class="col-sm-6"><label class="field-label" for="pPrice">Price (₱) *</label><input id="pPrice" type="number" min="0" step="0.01" class="form-control" required></div>
              <div class="col-sm-6"><label class="field-label" for="pCat">Category *</label><select id="pCat" class="form-select" required></select></div>
            </div>
            <div><label class="field-label" for="pStock">Inventory quantity *</label><input id="pStock" type="number" min="0" max="2147483647" step="1" class="form-control" value="0" required><p class="hint">Units in stock. Customers cannot order this product when the quantity is 0.</p></div>
            <label class="form-check form-switch m-0"><input id="pActive" class="form-check-input" type="checkbox" checked> <span class="form-check-label">Visible to customers</span></label>
            <label class="form-check form-switch m-0"><input id="pPopular" class="form-check-input" type="checkbox"> <span class="form-check-label">Show in "Popular This Week"</span></label>
          </div>
          <div class="col-12"><div id="productError" class="form-error m-0" hidden></div></div>
        </div>
      </div>
      <div class="modal-footer"><button type="button" class="btn-outline-green sm" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn-dark-green sm"><i data-icon="check"></i> Save Product</button></div>
    </form>
  </div></div>
</div>

<div class="modal fade" id="categoryModal" tabindex="-1" aria-labelledby="categoryModalTitle">
  <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
    <form id="categoryForm" novalidate>
      <div class="modal-header"><h5 class="modal-title" id="categoryModalTitle">Add Category</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
      <div class="modal-body d-grid gap-3">
        <div><label class="field-label" for="cName">Category Name *</label><input id="cName" type="text" class="form-control" maxlength="30" required></div>
        <div>
          <span class="field-label">Picture</span>
          <div class="img-drop sm" id="cImgPreview"><img alt="Category picture preview" hidden><span class="img-empty"><i data-icon="grid"></i>No picture: a grid icon is shown</span></div>
          <div class="d-flex flex-wrap gap-2 mt-2">
            <label class="btn-outline-green sm file-btn"><i data-icon="upload"></i> Upload picture<input id="cImgFile" type="file" accept="image/*" hidden></label>
            <button type="button" class="btn-outline-green sm" id="cImgClear">Remove</button>
          </div>
        </div>
        <div id="categoryError" class="form-error m-0" hidden></div>
      </div>
      <div class="modal-footer"><button type="button" class="btn-outline-green sm" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn-dark-green sm"><i data-icon="check"></i> Save Category</button></div>
    </form>
  </div></div>
</div>

<div class="modal fade" id="orderModal" tabindex="-1" aria-labelledby="orderModalTitle">
  <div class="modal-dialog modal-dialog-centered modal-lg modal-dialog-scrollable"><div class="modal-content">
    <div class="modal-header"><h5 class="modal-title" id="orderModalTitle">Order Details</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
    <div class="modal-body" id="orderModalBody"></div>
  </div></div>
</div>

<div class="modal fade" id="receiptModal" tabindex="-1" aria-labelledby="receiptModalTitle">
  <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
    <div class="modal-header"><h5 class="modal-title" id="receiptModalTitle">Receipt</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
    <div class="modal-body" id="receiptModalBody"></div>
  </div></div>
</div>

<div class="modal fade" id="customerModal" tabindex="-1" aria-labelledby="customerModalTitle">
  <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
    <form id="customerForm" novalidate>
      <div class="modal-header"><h5 class="modal-title" id="customerModalTitle">Edit Customer</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
      <div class="modal-body row g-3">
        <div class="col-sm-6"><label class="field-label" for="cuFirst">First Name</label><input id="cuFirst" type="text" class="form-control" required></div>
        <div class="col-sm-6"><label class="field-label" for="cuLast">Last Name</label><input id="cuLast" type="text" class="form-control" required></div>
        <div class="col-12"><label class="field-label" for="cuEmail">Email Address</label><input id="cuEmail" type="email" class="form-control" required></div>
        <div class="col-12"><label class="field-label" for="cuPhone">Phone Number</label><input id="cuPhone" type="tel" class="form-control" required></div>
        <div class="col-12"><label class="field-label" for="cuAddress">Address</label><input id="cuAddress" type="text" class="form-control" required></div>
        <div class="col-12"><label class="field-label" for="cuPass">New Password <span class="hint d-inline">(leave empty to keep)</span></label><input id="cuPass" type="text" class="form-control" autocomplete="off"></div>
        <div class="col-12"><div id="customerError" class="form-error m-0" hidden></div></div>
      </div>
      <div class="modal-footer"><button type="button" class="btn-outline-green sm" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn-dark-green sm">Save Changes</button></div>
    </form>
  </div></div>
</div>

<div class="modal fade" id="slipModal" tabindex="-1" aria-labelledby="slipModalTitle">
  <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable"><div class="modal-content">
    <div class="modal-header"><h5 class="modal-title" id="slipModalTitle">Print Orders Slip</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
    <div class="modal-body slip-modal-body">
      <div class="slip-filter">
        <div class="slip-filter-field">
          <label class="field-label m-0" for="slipCustomer">Customer</label>
          <select id="slipCustomer" class="form-select form-select-sm"></select>
        </div>
        <div class="slip-filter-field">
          <label class="field-label m-0" for="slipStatus">Order status</label>
          <select id="slipStatus" class="form-select form-select-sm"></select>
        </div>
      </div>
      <div id="slipPreview" class="slip-preview"></div>
    </div>
    <div class="modal-footer"><button type="button" class="btn-outline-green sm" data-bs-dismiss="modal">Close</button><button type="button" class="btn-dark-green sm" id="slipPrintBtn"><i data-icon="printer"></i> Print</button></div>
  </div></div>
</div>

<!-- Only this part is printed when "Print" is pressed -->
<div id="printArea" aria-hidden="true"></div>

<div class="modal fade" id="confirmModal" tabindex="-1" aria-labelledby="confirmTitle">
  <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
    <div class="modal-header"><h5 class="modal-title" id="confirmTitle">Are you sure?</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
    <div class="modal-body"><p id="confirmText" class="m-0"></p></div>
    <div class="modal-footer"><button type="button" class="btn-outline-green sm" data-bs-dismiss="modal">Cancel</button><button type="button" class="btn-danger-green sm" id="confirmYes">Delete</button></div>
  </div></div>
</div>

<div class="toast-container position-fixed toast-pos">
  <div id="appToast" class="toast align-items-center" role="status" aria-live="polite" aria-atomic="true">
    <div class="d-flex"><div class="toast-body" id="toastText">Saved</div><button type="button" class="btn-close me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>
  </div>
</div>

<script src="frontend/assets/vendor/bootstrap.bundle.min.js"></script>
<script src="frontend/js/shared.js?v=currency-wrap-20261217"></script>
<script src="frontend/js/admin.js?v=customer-print-20261217"></script>
</body>
</html>

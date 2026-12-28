<?php
declare(strict_types=1);
define('STAFE_PAGE', true);
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Sta.fe Palards Store</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="icon" href="images/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gloock&family=Inter:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="frontend/assets/vendor/bootstrap.min.css">
<link rel="stylesheet" href="frontend/css/style.css">
</head>
<body>

<!-- ============ LOGIN ============ -->
<section id="view-login" class="auth-screen" hidden>
  <div class="auth-bg"></div>
  <div class="container-xl auth-wrap">
    <div class="row align-items-center g-4 g-lg-5">
      <div class="col-lg-6 login-brand">
        <img src="images/logo.png" alt="Sta.fe Palards Store logo" class="login-logo">
        <h1 class="login-name">Sta.fe&nbsp; Palards</h1>
        <p class="login-sub">Store Online Ordering System</p>
        <p class="login-tag">Your Local Store,<br>Now Just a Click Away!</p>
        <svg class="login-cart d-none d-lg-block" viewBox="0 0 440 430" fill="none" aria-hidden="true">
          <path d="M2 4h26c8 0 12 4 14 12l58 330" stroke="#fff" stroke-width="2.5"/>
          <path d="M50 66h356c12 0 18 6 16 18l-18 140c-3 22-16 36-38 36H92" stroke="#fff" stroke-width="2.5"/>
          <path d="M100 346c4 12 12 18 26 18h248" stroke="#fff" stroke-width="2.5"/>
          <circle cx="126" cy="380" r="42" stroke="#fff" stroke-width="2.5"/>
          <circle cx="334" cy="380" r="42" stroke="#fff" stroke-width="2.5"/>
        </svg>
      </div>
      <div class="col-lg-6">
        <div class="auth-card login-card">
          <h2 class="auth-title">Welcome Back!</h2>
          <p class="auth-lead">Log in to your account to continue ordering your favorite products.</p>
          <form id="loginForm" novalidate>
            <div class="icon-input">
              <i data-icon="user"></i>
              <input id="loginUser" class="form-control" type="text" placeholder="Email or Username" autocomplete="username" aria-label="Email or Username" required>
            </div>
            <div class="icon-input">
              <i data-icon="lock"></i>
              <input id="loginPass" class="form-control" type="password" placeholder="Password" autocomplete="current-password" aria-label="Password" required>
              <button type="button" class="eye-btn" data-toggle-pass="loginPass" aria-label="Show password"><i data-icon="eye"></i></button>
            </div>
            <div class="d-flex justify-content-between align-items-center small-row">
              <label class="form-check m-0"><input id="rememberMe" class="form-check-input" type="checkbox"> <span class="form-check-label">Remember me</span></label>
              <a href="#" class="link-dark-green" data-bs-toggle="modal" data-bs-target="#forgotModal">Forgot password?</a>
            </div>
            <div id="loginError" class="form-error" hidden></div>
            <button class="btn-login" type="submit">Log In</button>
            <div class="or-line"><span>or</span></div>
            <a href="#register" class="btn-soft-outline">Create an Account</a>
            <p class="demo-hint">Demo account: <b>customer@example.invalid</b> or <b>demo_customer</b> · password <b>alem1234</b></p>
          </form>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ============ REGISTER ============ -->
<section id="view-register" class="auth-screen" hidden>
  <div class="auth-bg"></div>
  <div class="container-xl auth-wrap">
    <div class="register-card">
      <aside class="register-side" aria-label="Store features">
        <img src="images/logo.png" alt="Sta.fe Palards Store logo" class="register-logo">
        <ul class="feature-list">
          <li><i data-icon="cart"></i><div><b>Wide Selection</b><span>Fresh and quality products from our local store.</span></div></li>
          <li><i data-icon="shield"></i><div><b>Safe &amp; Secure</b><span>Your information is always protected.</span></div></li>
          <li><i data-icon="truck"></i><div><b>Fast &amp; Easy Ordering</b><span>Shop from home, we've got you covered.</span></div></li>
        </ul>
      </aside>
      <div class="register-main">
        <div class="register-head">
          <div class="avatar-xl"><i data-icon="userFill"></i></div>
          <div>
            <h2 class="auth-title">Create an Account</h2>
            <p class="auth-lead m-0">Join Sta.fe Palards Store and start ordering your favorite products today!</p>
          </div>
        </div>
        <form id="registerForm" class="row g-3" novalidate>
          <div class="col-md-6">
            <label class="field-label" for="regFirst">First Name *</label>
            <div class="icon-input sm"><i data-icon="user"></i><input id="regFirst" type="text" class="form-control" placeholder="Enter your first name" required></div>
          </div>
          <div class="col-md-6">
            <label class="field-label" for="regLast">Last Name *</label>
            <div class="icon-input sm"><i data-icon="user"></i><input id="regLast" type="text" class="form-control" placeholder="Enter your last name" required></div>
          </div>
          <div class="col-12">
            <label class="field-label" for="regEmail">Email Address *</label>
            <div class="icon-input sm"><i data-icon="mail"></i><input id="regEmail" type="email" class="form-control" placeholder="example@email.com" required></div>
          </div>
          <div class="col-md-6">
            <label class="field-label" for="regPhone">Phone Number *</label>
            <div class="icon-input sm"><i data-icon="phone"></i><input id="regPhone" type="tel" class="form-control" placeholder="Include country code" required></div>
          </div>
          <div class="col-md-6">
            <label class="field-label" for="regAddress">Address *</label>
            <div class="icon-input sm"><i data-icon="pin"></i><input id="regAddress" type="text" class="form-control" placeholder="Enter your complete address" required></div>
          </div>
          <div class="col-md-6">
            <label class="field-label" for="regPass">Password *</label>
            <div class="icon-input sm"><i data-icon="lock"></i><input id="regPass" type="password" class="form-control" autocomplete="new-password" placeholder="Create a password" required>
              <button type="button" class="eye-btn" data-toggle-pass="regPass" aria-label="Show password"><i data-icon="eye"></i></button></div>
          </div>
          <div class="col-md-6">
            <label class="field-label" for="regPass2">Confirm Password *</label>
            <div class="icon-input sm"><i data-icon="lock"></i><input id="regPass2" type="password" class="form-control" autocomplete="new-password" placeholder="Confirm your password" required>
              <button type="button" class="eye-btn" data-toggle-pass="regPass2" aria-label="Show password"><i data-icon="eye"></i></button></div>
          </div>
          <div class="col-12">
            <label class="form-check m-0 terms"><input id="regTerms" class="form-check-input" type="checkbox"> <span class="form-check-label">I agree to the Terms and Condition and Privacy Policy.</span></label>
          </div>
          <div class="col-12"><div id="registerError" class="form-error" hidden></div></div>
          <div class="col-12 register-actions">
            <button class="btn-login" type="submit"><i data-icon="userPlus"></i> Create Account</button>
            <div class="or-line"><span>or</span></div>
            <button type="button" id="googleBtn" class="btn-soft-outline"><img src="images/google.png" alt="" width="30" height="30"> Sign up with Google</button>
            <p class="text-center small m-0 mt-2">Already have an account? <a href="#login" class="link-dark-green fw-semibold">Sign In here</a></p>
          </div>
        </form>
      </div>
    </div>
  </div>
</section>

<!-- ============ APP SHELL ============ -->
<div id="appShell" class="app-shell" hidden>
  <!-- Sidebar (offcanvas on small screens) -->
  <aside class="offcanvas-lg offcanvas-start sidebar" tabindex="-1" id="sidebar" aria-label="Main menu">
    <div class="sidebar-brand">
      <img src="images/logo.png" alt="Sta.fe Palards Store logo">
      <div><b>Sta.fe Palards</b><span>Store</span></div>
      <button type="button" class="btn-close d-lg-none ms-auto" data-bs-dismiss="offcanvas" data-bs-target="#sidebar" aria-label="Close menu"></button>
    </div>
    <nav class="side-nav">
      <a href="#home" data-nav="home"><i data-icon="home"></i>Home</a>
      <a href="#products" data-nav="products"><i data-icon="bag"></i>Products</a>
      <a href="#cart" data-nav="cart"><i data-icon="cart"></i>My Cart <span class="nav-count" id="navCartCount" hidden>0</span></a>
      <a href="#orders" data-nav="orders"><i data-icon="clipboard"></i>Orders</a>
      <a href="#receipts" data-nav="receipts"><i data-icon="receipt"></i>My Receipts</a>
      <a href="#account" data-nav="account"><i data-icon="user"></i>My Account</a>
    </nav>
  </aside>

  <div class="main">
    <header class="topbar">
      <button class="icon-btn d-lg-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebar" aria-controls="sidebar" aria-label="Open menu"><i data-icon="menu"></i></button>
      <form id="searchForm" class="search-box" role="search">
        <input id="searchInput" type="search" placeholder="Search for products.." aria-label="Search for products">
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
          <span class="avatar-sm"><i data-icon="user"></i></span>
          <span class="d-none d-sm-inline">Hi, <span id="hiName">Alem</span></span>
          <i data-icon="chevron"></i>
        </button>
        <ul class="dropdown-menu dropdown-menu-end">
          <li><a class="dropdown-item" href="#account"><i data-icon="user"></i> My Account</a></li>
          <li><a class="dropdown-item" href="#orders"><i data-icon="clipboard"></i> My Orders</a></li>
          <li><hr class="dropdown-divider"></li>
          <li><button class="dropdown-item" type="button" id="logoutBtn"><i data-icon="logout"></i> Log Out</button></li>
        </ul>
      </div>
    </header>

    <main class="content">
      <?php require __DIR__ . '/pages/home.php'; ?>

      <?php require __DIR__ . '/pages/products.php'; ?>

      <?php require __DIR__ . '/pages/cart.php'; ?>

      <!-- PAYMENT -->
      <section id="view-payment" class="view" hidden>
        <h1 class="page-title">Payment Method</h1>
        <p class="page-sub fs-5">Choose your payment method.</p>
        <div class="pay-list" id="payList" role="radiogroup" aria-label="Payment method"></div>
        <div class="step-actions">
          <a href="#cart" class="btn-outline-green"><i data-icon="arrowLeft"></i> Back</a>
          <a href="#review" class="btn-dark-green">Continue to Review <i data-icon="arrowRight"></i></a>
        </div>
      </section>

      <!-- REVIEW -->
      <section id="view-review" class="view" hidden>
        <h1 class="page-title">Review Order</h1>
        <p class="page-sub">Please check your order details before placing it.</p>
        <div id="reviewBody"></div>
      </section>

      <?php require __DIR__ . '/pages/order.php'; ?>

      <?php require __DIR__ . '/pages/receipts.php'; ?>

      <?php require __DIR__ . '/pages/account.php'; ?>
    </main>
  </div>
</div>

<!-- ============ MODALS ============ -->
<div class="modal fade" id="forgotModal" tabindex="-1" aria-labelledby="forgotTitle">
  <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
    <div class="modal-header"><h5 class="modal-title" id="forgotTitle">Forgot password?</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
    <div class="modal-body">
      <p>Visit or message Sta.fe Palards Store and the staff will reset your password for you. Bring a valid ID or the phone number on your account.</p>
      <p class="m-0 small text-secondary">This version of the app has no email server, so reset links cannot be sent online yet.</p>
    </div>
    <div class="modal-footer"><button type="button" class="btn-dark-green sm" data-bs-dismiss="modal">Okay</button></div>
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

<div class="modal fade" id="profileModal" tabindex="-1" aria-labelledby="profileModalTitle">
  <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
    <form id="profileForm" novalidate>
      <div class="modal-header"><h5 class="modal-title" id="profileModalTitle">Edit Profile</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
      <div class="modal-body row g-3">
        <div class="col-sm-6"><label class="field-label" for="pfFirst">First Name</label><input id="pfFirst" type="text" class="form-control" required></div>
        <div class="col-sm-6"><label class="field-label" for="pfLast">Last Name</label><input id="pfLast" type="text" class="form-control" required></div>
        <div class="col-12"><label class="field-label" for="pfEmail">Email Address</label><input id="pfEmail" type="email" class="form-control" required></div>
        <div class="col-12"><label class="field-label" for="pfPhone">Phone Number</label><input id="pfPhone" type="tel" class="form-control" required></div>
        <div class="col-12"><label class="field-label" for="pfAddress">Address</label><input id="pfAddress" type="text" class="form-control" required></div>
        <div class="col-12"><div id="profileError" class="form-error" hidden></div></div>
      </div>
      <div class="modal-footer"><button type="button" class="btn-outline-green sm" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn-dark-green sm">Save Changes</button></div>
    </form>
  </div></div>
</div>

<div class="modal fade" id="addressModal" tabindex="-1" aria-labelledby="addressModalTitle">
  <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
    <form id="addressForm" novalidate>
      <div class="modal-header"><h5 class="modal-title" id="addressModalTitle">Delivery Address</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
      <div class="modal-body">
        <label class="field-label" for="addrInput">Complete address</label>
        <textarea id="addrInput" class="form-control" rows="3" required></textarea>
        <p class="small text-secondary mt-2 mb-0">Include your purok and a landmark so the rider finds you quickly.</p>
      </div>
      <div class="modal-footer"><button type="button" class="btn-outline-green sm" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn-dark-green sm">Save Address</button></div>
    </form>
  </div></div>
</div>

<div class="modal fade" id="passwordModal" tabindex="-1" aria-labelledby="passwordModalTitle">
  <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
    <form id="passwordForm" novalidate>
      <div class="modal-header"><h5 class="modal-title" id="passwordModalTitle">Change Password</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
      <div class="modal-body d-grid gap-3">
        <div><label class="field-label" for="pwCurrent">Current password</label><input id="pwCurrent" type="password" class="form-control" autocomplete="current-password" required></div>
        <div><label class="field-label" for="pwNew">New password</label><input id="pwNew" type="password" class="form-control" autocomplete="new-password" required></div>
        <div><label class="field-label" for="pwNew2">Confirm new password</label><input id="pwNew2" type="password" class="form-control" autocomplete="new-password" required></div>
        <div id="passwordError" class="form-error" hidden></div>
      </div>
      <div class="modal-footer"><button type="button" class="btn-outline-green sm" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn-dark-green sm">Update Password</button></div>
    </form>
  </div></div>
</div>

<div class="modal fade" id="notifModal" tabindex="-1" aria-labelledby="notifModalTitle">
  <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
    <div class="modal-header"><h5 class="modal-title" id="notifModalTitle">Notification Settings</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
    <div class="modal-body d-grid gap-3">
      <label class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" id="nsOrder" checked> <span class="form-check-label">Order status updates</span></label>
      <label class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" id="nsPromo" checked> <span class="form-check-label">Promos and new products</span></label>
      <label class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" id="nsSms"> <span class="form-check-label">SMS reminders on delivery day</span></label>
    </div>
    <div class="modal-footer"><button type="button" class="btn-dark-green sm" data-bs-dismiss="modal" id="saveNotif">Save</button></div>
  </div></div>
</div>

<div class="toast-container position-fixed toast-pos">
  <div id="appToast" class="toast align-items-center" role="status" aria-live="polite" aria-atomic="true">
    <div class="d-flex"><div class="toast-body" id="toastText">Saved</div><button type="button" class="btn-close me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>
  </div>
</div>

<script src="frontend/assets/vendor/bootstrap.bundle.min.js"></script>
<script src="frontend/js/shared.js?v=currency-wrap-20261217"></script>
<script src="frontend/js/app.js"></script>
</body>
</html>

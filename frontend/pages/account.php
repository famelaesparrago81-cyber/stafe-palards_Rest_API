<?php if (!defined('STAFE_PAGE')) { http_response_code(404); exit; } ?>
<!-- ACCOUNT -->
<section id="view-account" class="view" hidden>
  <h1 class="page-title">My Account</h1>
  <p class="page-sub">Manage your personal information and account settings.</p>
  <div class="box profile-box">
    <div class="avatar-xl"><i data-icon="userFill"></i></div>
    <div>
      <h2 class="profile-name" id="profName">Demo Customer</h2>
      <p class="profile-email" id="profEmail">customer@example.invalid</p>
      <button class="btn-outline-green sm" type="button" data-bs-toggle="modal" data-bs-target="#profileModal"><i data-icon="userPen"></i> Edit Profile</button>
    </div>
  </div>
  <div class="row g-4 mt-1">
    <div class="col-lg-7">
      <div class="box info-box">
        <div class="box-head"><h3>Personal Information</h3><button class="link-btn" type="button" data-bs-toggle="modal" data-bs-target="#profileModal">Edit</button></div>
        <dl class="info-list" id="infoList"></dl>
      </div>
    </div>
    <div class="col-lg-5">
      <div class="box settings-box">
        <h3>Account Settings</h3>
        <button type="button" class="setting-item" data-bs-toggle="modal" data-bs-target="#passwordModal"><span class="set-ic solid"><i data-icon="lock"></i></span>Change Password</button>
        <button type="button" class="setting-item" data-bs-toggle="modal" data-bs-target="#notifModal"><span class="set-ic solid"><i data-icon="bellFill"></i></span>Notification Settings</button>
        <button type="button" class="setting-item" data-bs-toggle="modal" data-bs-target="#addressModal"><span class="set-ic"><i data-icon="package"></i></span>Delivery Address</button>
        <a href="#payment" class="setting-item"><span class="set-ic solid"><i data-icon="card"></i></span>Payment Methods</a>
      </div>
    </div>
  </div>
</section>

<?php if (!defined('STAFE_PAGE')) { http_response_code(404); exit; } ?>
<!-- RECEIPTS -->
<section id="view-receipts" class="view" hidden>
  <h1 class="page-title">My Receipts</h1>
  <p class="page-sub text-green">View receipts for your previous orders.</p>
  <div class="table-wrap">
    <table class="data-table receipts-table">
      <thead><tr><th>Receipt #</th><th>Order #</th><th>Date</th><th class="num">Total</th><th>Payment Method</th><th>Status</th><th>Action</th></tr></thead>
      <tbody id="receiptRows"></tbody>
    </table>
  </div>
</section>

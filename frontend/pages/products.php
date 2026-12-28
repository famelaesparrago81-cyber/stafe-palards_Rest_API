<?php if (!defined('STAFE_PAGE')) { http_response_code(404); exit; } ?>
<!-- PRODUCTS -->
<section id="view-products" class="view" hidden>
  <div class="page-head d-flex flex-wrap justify-content-between align-items-start gap-3">
    <div>
      <h1 class="page-title">Products</h1>
      <p class="page-sub">Browse our available products and add them to your cart.</p>
    </div>
    <select id="categorySelect" class="form-select cat-select" aria-label="Filter by category"></select>
  </div>
  <div id="searchNote" class="search-note" hidden></div>
  <div class="product-grid" id="productGrid"></div>
</section>

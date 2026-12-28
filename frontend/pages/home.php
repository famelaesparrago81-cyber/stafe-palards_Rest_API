<?php if (!defined('STAFE_PAGE')) { http_response_code(404); exit; } ?>
<!-- HOME -->
<section id="view-home" class="view" hidden>
  <div class="hero-banner"><img src="images/banner.jpg" alt="Inside Sta.fe Palards Store: snack aisle and drinks"></div>
  <div class="section-head">
    <h2 class="h-section">Shop by Category</h2>
    <a href="#products" class="view-all">View All <i data-icon="arrowRight"></i></a>
  </div>
  <div class="category-grid" id="categoryGrid"></div>
  <div class="section-head mt-5">
    <h2 class="h-section">Popular This Week</h2>
    <a href="#products" class="view-all">See Products <i data-icon="arrowRight"></i></a>
  </div>
  <div class="product-grid" id="popularGrid"></div>
</section>

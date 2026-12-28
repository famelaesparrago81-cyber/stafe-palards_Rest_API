/* Sta.fe Palards Store — customer app logic (vanilla JavaScript + Bootstrap 5)
   All data comes from the MySQL database through the FastAPI store API.
   Products, categories, payment methods, delivery fee, banner and announcement
   are managed by the admin panel (admin.php). */
(function () {
  "use strict";
  const SP = window.SP;
  const { svg, paintIcons, peso, esc, fmtDate, statusClass, STATUSES, api } = SP;

  /* ---------------- Data (loaded from the database) ---------------- */
  let catalog = { categories: [], products: [], payments: [], settings: { deliveryFee: 0, announcement: "", banner: "images/banner.jpg" } };
  let me = null; // logged-in customer
  const state = { cart: [], payment: "cod", orders: [], receipts: [], notifs: { order: true, promo: true, sms: false } };
  let lastSig = "";

  function apply(boot) {
    if (!boot) return;
    catalog = boot.catalog || catalog;
    me = boot.user || null;
    if (me) {
      state.cart = boot.cart || [];
      state.payment = boot.payment || "cod";
      state.orders = boot.orders || [];
      state.receipts = boot.receipts || [];
      state.notifs = boot.notifs || state.notifs;
    } else {
      state.cart = []; state.orders = []; state.receipts = [];
    }
    if (!enabledPayments().some((p) => p.id === state.payment) && enabledPayments()[0]) state.payment = enabledPayments()[0].id;
    lastSig = JSON.stringify(boot);
  }

  const activeProducts = () => catalog.products.filter((p) => p.active);
  const product = (id) => activeProducts().find((p) => p.id === id) || null;
  const enabledPayments = () => catalog.payments.filter((p) => p.enabled);
  const payInfo = (id) => catalog.payments.find((p) => p.id === id) || enabledPayments()[0] || { id, name: id, desc: "", img: "" };
  const deliveryFee = () => Number(catalog.settings.deliveryFee) || 0;
  const feeFor = (pay) => (pay === "store" ? 0 : deliveryFee());
  const imgOf = (p) => (p && p.img) || "images/logo.png";

  /* ---------------- Helpers ---------------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const user = () => me;
  const fullName = (u) => u ? (u.first + " " + u.last).trim() : "";
  const cartLines = () => state.cart.map((i) => ({ p: product(i.id), qty: i.qty })).filter((x) => x.p && x.qty > 0);
  const cartSubtotal = () => cartLines().reduce((s, x) => s + x.p.price * x.qty, 0);
  const itemCount = (items) => items.reduce((s, i) => s + i.qty, 0);

  let toastObj;
  function toast(msg, isError) {
    $("#toastText").textContent = msg;
    $("#appToast").classList.toggle("toast-error", !!isError);
    toastObj = toastObj || bootstrap.Toast.getOrCreateInstance($("#appToast"), { delay: 2600 });
    toastObj.show();
  }
  function showError(el, msg) { el.textContent = msg; el.hidden = !msg; }
  // Disables a button while a request is running
  function busy(btn, on) {
    if (!btn) return;
    btn.disabled = on;
    btn.classList.toggle("is-busy", on);
  }
  function handleError(err, el) {
    if (err.status === 401) { me = null; route(); toast("Your session ended. Please log in again.", true); return; }
    if (el) showError(el, err.message); else toast(err.message, true);
  }

  /* ---------------- Routing ---------------- */
  const APP_VIEWS = ["home", "products", "cart", "payment", "review", "orders", "receipts", "account"];
  const NAV_FOR = { payment: "cart", review: "cart" };
  let productFilter = "All";
  let searchTerm = "";
  let orderTab = "All";
  let currentView = "";

  const renderers = () => ({ home: renderHome, products: renderProducts, cart: renderCart, payment: renderPayment,
    review: renderReview, orders: renderOrders, receipts: renderReceipts, account: renderAccount });

  function route() {
    let v = (location.hash || "").replace("#", "");
    const loggedIn = !!user();
    if (!loggedIn && v !== "register") v = "login";
    if (loggedIn && (v === "login" || v === "register" || !APP_VIEWS.includes(v))) v = "home";
    if (v === "review" && !cartLines().length) v = "cart";
    currentView = v;

    $("#view-login").hidden = v !== "login";
    $("#view-register").hidden = v !== "register";
    $("#appShell").hidden = !APP_VIEWS.includes(v);
    APP_VIEWS.forEach((name) => { $("#view-" + name).hidden = name !== v; });
    $$(".side-nav a").forEach((a) => a.classList.toggle("active", a.dataset.nav === (NAV_FOR[v] || v)));

    const oc = bootstrap.Offcanvas.getInstance($("#sidebar"));
    if (oc) oc.hide();

    const r = renderers()[v];
    if (r) r();
    if (loggedIn) renderChrome();
    document.title = "Sta.fe Palards Store";
    window.scrollTo(0, 0);
    paintIcons();
  }
  const go = (v) => { if (location.hash === "#" + v) route(); else location.hash = v; };

  // Re-draw the current screen in place (used when the admin changes data)
  function refresh() {
    if (!user()) { if (currentView !== "login" && currentView !== "register") route(); return; }
    if (currentView === "login" || currentView === "register") { route(); return; }
    if (currentView === "review" && !cartLines().length) { go("cart"); return; }
    const r = renderers()[currentView];
    if (r) r();
    renderChrome();
    paintIcons();
  }

  /* ---------------- Shared chrome ---------------- */
  function renderChrome() {
    const u = user();
    if (!u) return;
    $("#hiName").textContent = u.first || "there";
    const n = itemCount(cartLines());
    const badge = $("#navCartCount");
    badge.textContent = n; badge.hidden = n === 0;

    const notes = [];
    if (state.notifs.order) {
      state.orders.filter((o) => o.status !== "Delivered").forEach((o) => notes.push({
        icon: o.status === "Out for Delivery" ? "truck" : "clipboard",
        text: o.status === "Out for Delivery" ? `${o.id} is on its way to you.` : `${o.id} is ${o.status.toLowerCase()}.`,
        sub: fmtDate(o.date)
      }));
    }
    const ann = (catalog.settings.announcement || "").trim();
    if (state.notifs.promo && ann) notes.push({ icon: "bag", text: ann, sub: "Store news" });
    $("#bellDot").hidden = notes.length === 0;
    $("#notifMenu").innerHTML = notes.length
      ? '<h6 class="dropdown-header">Notifications</h6>' + notes.map((n2) =>
        `<div class="notif-item"><i data-icon="${n2.icon}"></i><div>${esc(n2.text)}<small>${esc(n2.sub)}</small></div></div>`).join("")
      : '<div class="notif-item">You\'re all caught up.</div>';
  }

  /* ---------------- Cart (saved to the database) ---------------- */
  let cartTimer = null, cartSaving = 0, lastLocalChange = 0;
  function saveCart() {
    lastLocalChange = Date.now();
    clearTimeout(cartTimer);
    cartTimer = setTimeout(() => {
      cartSaving++;
      api("store", "cart_save", { cart: state.cart })
        .catch((err) => handleError(err))
        .finally(() => { cartSaving--; lastLocalChange = Date.now(); });
    }, 300);
  }

  /* ---------------- Product cards ---------------- */
  function productCard(p) {
    const outOfStock = Number(p.stock) < 1;
    const line = state.cart.find((item) => item.id === p.id);
    const limitReached = !outOfStock && line && line.qty >= Number(p.stock);
    return `<article class="product-card">
      <div class="p-img${p.cover ? " cover" : ""}"><img src="${esc(imgOf(p))}" alt="${esc(p.name)}" loading="lazy"></div>
      <div class="p-body">
        <h3>${esc(p.name)}</h3>
        <div class="price">${peso(p.price)}</div>
        <button class="btn-add" type="button" data-add="${esc(p.id)}"${outOfStock || limitReached ? " disabled" : ""}>${outOfStock ? "Out of Stock" : limitReached ? "Limit Reached" : '<i data-icon="cart"></i> Add to Cart'}</button>
      </div>
    </article>`;
  }
  function addToCart(id, btn) {
    const p = product(id);
    if (!p || Number(p.stock) < 1) { toast("Sorry, this product is no longer available.", true); refresh(); return; }
    const line = state.cart.find((c) => c.id === id);
    if (line && line.qty >= Number(p.stock)) { toast(`Only ${p.stock} ${Number(p.stock) === 1 ? "unit" : "units"} of ${p.name} available.`, true); return; }
    if (line) line.qty += 1; else state.cart.push({ id, qty: 1 });
    saveCart(); renderChrome();
    toast(`${p.name} added to cart`);
    if (btn) {
      btn.classList.add("added");
      btn.innerHTML = '<i data-icon="check"></i> Added';
      paintIcons(btn);
      setTimeout(() => {
        const current = product(id);
        const currentLine = state.cart.find((item) => item.id === id);
        const soldOut = !current || Number(current.stock) < 1;
        const limitReached = !soldOut && currentLine && currentLine.qty >= Number(current.stock);
        btn.classList.remove("added");
        btn.disabled = soldOut || limitReached;
        btn.innerHTML = soldOut ? "Out of Stock" : limitReached ? "Limit Reached" : '<i data-icon="cart"></i> Add to Cart';
        paintIcons(btn);
      }, 1200);
    }
  }

  /* ---------------- Views ---------------- */
  function renderHome() {
    const banner = $(".hero-banner img");
    const src = catalog.settings.banner || "images/banner.jpg";
    if (banner && banner.getAttribute("src") !== src) banner.src = src;
    $("#categoryGrid").innerHTML = catalog.categories.map((c) => `
      <a href="#products" class="cat-card" data-cat="${esc(c.name)}">
        <div class="cat-img">${c.img ? `<img src="${esc(c.img)}" alt="">` : svg("grid")}</div>
        <span>${esc(c.name)}</span>
      </a>`).join("") || `<div class="empty-state">${svg("grid")}<h3>No categories yet</h3><p>Check back soon.</p></div>`;
    let popular = activeProducts().filter((p) => p.popular);
    if (!popular.length) popular = activeProducts().slice(0, 4);
    $("#popularGrid").innerHTML = popular.length ? popular.map(productCard).join("")
      : `<div class="empty-state">${svg("bag")}<h3>No products yet</h3><p>Check back soon.</p></div>`;
  }

  function renderProducts() {
    if (productFilter !== "All" && !catalog.categories.some((c) => c.name === productFilter)) productFilter = "All";
    const sel = $("#categorySelect");
    sel.innerHTML = ['<option value="All">All Categories</option>']
      .concat(catalog.categories.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`)).join("");
    sel.value = productFilter;

    const q = searchTerm.trim().toLowerCase();
    const list = activeProducts().filter((p) =>
      (productFilter === "All" || p.cat === productFilter) &&
      (!q || (p.name + " " + p.desc + " " + p.cat).toLowerCase().includes(q)));

    const note = $("#searchNote");
    if (q) {
      note.hidden = false;
      note.innerHTML = `Showing results for “${esc(searchTerm)}” <button type="button" id="clearSearch">Clear search</button>`;
    } else note.hidden = true;

    $("#productGrid").innerHTML = list.length ? list.map(productCard).join("") :
      `<div class="empty-state">${svg("bag")}<h3>No products found</h3>
        <p>${q ? "Try another word, like “bread” or “coke”." : `We don't have ${esc(productFilter)} items online yet. Check back soon.`}</p>
        <button type="button" class="btn-outline-green sm" id="showAll">Show all products</button></div>`;
  }

  function summaryBox(sub, fee) {
    return `<div class="summary-box">
      <div class="rows">
        <div class="row-line"><span>Subtotal</span><span>${peso(sub)}</span></div>
        <div class="row-line"><span>Delivery Fee</span><span>${peso(fee)}</span></div>
      </div>
      <div class="total"><b>Total</b><span>${peso(sub + fee)}</span></div>
    </div>`;
  }

  function renderCart() {
    const lines = cartLines();
    if (!lines.length) {
      $("#cartBody").innerHTML = `<div class="empty-state">${svg("cart")}<h3>Your cart is empty</h3>
        <p>Add products and they will show up here.</p><a href="#products" class="btn-dark-green sm">Browse Products</a></div>`;
      return;
    }
    const sub = cartSubtotal();
    const fee = feeFor(state.payment);
    $("#cartBody").innerHTML = `
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th style="padding-left:2.6rem">Products</th><th>Price</th><th class="text-center">Quantity</th><th>Total</th><th><span class="visually-hidden">Remove</span></th></tr></thead>
        <tbody>${lines.map(({ p, qty }) => `
          <tr>
            <td><div class="prod-cell" style="padding-left:1.4rem"><div class="thumb${p.cover ? " cover" : ""}"><img src="${esc(imgOf(p))}" alt=""></div>${esc(p.name)}</div></td>
            <td class="num">${peso(p.price)}</td>
            <td class="text-center"><div class="qty">
              <button type="button" data-qty="${esc(p.id)}" data-d="-1" aria-label="Decrease ${esc(p.name)}">${svg("minus")}</button>
              <output aria-live="polite">${qty}</output>
              <button type="button" data-qty="${esc(p.id)}" data-d="1" aria-label="Increase ${esc(p.name)}" ${qty >= Number(p.stock) ? "disabled" : ""}>${svg("plus")}</button>
            </div></td>
            <td class="num">${peso(p.price * qty)}</td>
            <td><button type="button" class="trash" data-remove="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">${svg("trash")}</button></td>
          </tr>`).join("")}
        </tbody></table></div>
      <div class="cart-foot">${summaryBox(sub, fee)}</div>
      <div class="step-actions">
        <a href="#products" class="btn-outline-green"><i data-icon="arrowLeft"></i> Continue Shopping</a>
        <a href="#payment" class="btn-dark-green">Proceed to Checkout <i data-icon="arrowRight"></i></a>
      </div>`;
  }

  function renderPayment() {
    $("#payList").innerHTML = enabledPayments().map((p) => `
      <label class="pay-option">
        <input type="radio" name="pay" id="pay-${esc(p.id)}" value="${esc(p.id)}"${state.payment === p.id ? " checked" : ""}>
        <img src="${esc(p.img || "images/logo.png")}" alt="">
        <div><b>${esc(p.name)}</b><span>${esc(p.desc)}</span></div>
      </label>`).join("");
  }

  function renderReview() {
    const u = user();
    const pay = payInfo(state.payment);
    const lines = cartLines();
    const sub = cartSubtotal();
    const fee = feeFor(state.payment);
    $("#reviewBody").innerHTML = `
      <div class="review-cards">
        <div class="mini-box">
          <div class="head"><h3>${state.payment === "store" ? "Pickup information" : "Shipping information"}</h3>
            <a href="#account" class="edit" data-bs-toggle="modal" data-bs-target="#addressModal">Edit</a></div>
          <p>${esc(fullName(u))}</p><p>${esc(u.phone)}</p><p>${esc(state.payment === "store" ? "Pick up at Sta.fe Palards Store" : u.address)}</p>
        </div>
        <div class="mini-box">
          <div class="head"><h3>Payment Method</h3><a href="#payment" class="edit">Edit</a></div>
          <div class="pay-chip"><img src="${esc(pay.img || "images/logo.png")}" alt="">${esc(pay.name)}</div>
        </div>
      </div>
      <h2 class="sub-head">Order Items</h2>
      <div class="table-wrap"><table class="data-table review-table">
        <thead><tr><th style="padding-left:2.6rem">Products</th><th>Price</th><th class="text-center">Quantity</th><th>Total</th></tr></thead>
        <tbody>${lines.map(({ p, qty }) => `
          <tr><td><div class="prod-cell" style="padding-left:3rem"><div class="thumb${p.cover ? " cover" : ""}"><img src="${esc(imgOf(p))}" alt=""></div>${esc(p.name)}</div></td>
          <td class="num">${peso(p.price)}</td><td class="text-center num">${qty}</td><td class="num">${peso(p.price * qty)}</td></tr>`).join("")}
        </tbody></table></div>
      <div class="cart-foot">${summaryBox(sub, fee)}</div>
      <div class="step-actions">
        <a href="#payment" class="btn-outline-green"><i data-icon="arrowLeft"></i> Back</a>
        <button type="button" class="btn-dark-green" id="placeOrder"><i data-icon="lock"></i> Place Order</button>
      </div>`;
  }

  function placeOrder(btn) {
    if (!cartLines().length) { toast("Your cart is empty.", true); go("cart"); return; }
    clearTimeout(cartTimer);
    busy(btn, true);
    api("store", "place_order", { cart: state.cart, payment: state.payment })
      .then((res) => {
        apply(res.boot);
        orderTab = "All";
        go("orders");
        toast(`Order ${res.orderId} placed`);
        setTimeout(() => openOrder(res.orderId), 250);
      })
      .catch((err) => { busy(btn, false); handleError(err); poll(true); });
  }

  function renderOrders() {
    const mine = state.orders;
    $("#orderTabs").innerHTML = ["All"].concat(STATUSES).map((s) => {
      const c = s === "All" ? mine.length : mine.filter((o) => o.status === s).length;
      return `<button type="button" role="tab" aria-selected="${s === orderTab}" class="${s === orderTab ? "active" : ""}" data-tab="${s}">${s}${s !== "All" ? `<span class="count">(${c})</span>` : ""}</button>`;
    }).join("");
    const list = mine.filter((o) => orderTab === "All" || o.status === orderTab);
    $("#orderList").innerHTML = list.length ? list.map((o) => {
      const n = itemCount(o.items) || 1;
      return `<div class="order-row">
        <div><div class="order-id">${svg("leaf")}${esc(o.id)}</div>
          <div class="order-meta">${fmtDate(o.date)} | ${n} ${n === 1 ? "item" : "items"}</div></div>
        <div class="order-mid"><span class="status ${statusClass(o.status)}">${esc(o.status)}</span>
          <span class="order-total">${peso(SP.orderTotal(o))}</span></div>
        <button type="button" class="btn-view" data-order="${esc(o.id)}">View Details</button>
      </div>`;
    }).join("") : `<div class="p-4"><div class="empty-state">${svg("clipboard")}<h3>No ${esc(orderTab === "All" ? "" : orderTab.toLowerCase() + " ")}orders${orderTab === "All" ? " yet" : ""}</h3><p>Orders with this status will appear here.</p></div></div>`;
  }

  // Past orders/receipts use the name and price saved at the time of purchase
  function itemsTable(items, fee, total) {
    const sub = SP.itemsSubtotal(items);
    return `<table class="mini-table"><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Amount</th></tr></thead>
      <tbody>${items.map((i) => `<tr><td>${esc(i.name)}</td><td class="r">${i.qty}</td><td class="r">${peso(i.price * i.qty)}</td></tr>`).join("")}</tbody>
      <tfoot>${fee != null ? `<tr><td colspan="2">Subtotal</td><td class="r">${peso(sub)}</td></tr><tr><td colspan="2">Delivery Fee</td><td class="r">${peso(fee)}</td></tr>` : ""}
      <tr><td colspan="2">Total</td><td class="r">${peso(total)}</td></tr></tfoot></table>`;
  }

  function openOrder(id) {
    const o = state.orders.find((x) => x.id === id);
    if (!o) return;
    const u = user();
    const step = STATUSES.indexOf(o.status);
    const deliverTo = o.payment === "store" ? "Sta.fe Palards Store" : (o.customerName || fullName(u)) + ", " + (o.address || u.address);
    $("#orderModalTitle").textContent = o.id;
    $("#orderModalBody").innerHTML = `
      <div class="tracker">${STATUSES.map((s, i) => `<div class="${i <= step ? "done" : ""}">${s}</div>`).join("")}</div>
      <dl class="kv">
        <dt>Status</dt><dd><span class="status ${statusClass(o.status)}">${esc(o.status)}</span></dd>
        <dt>Date</dt><dd>${fmtDate(o.date)}</dd>
        <dt>Payment</dt><dd>${esc(payInfo(o.payment).name)}</dd>
        <dt>${o.payment === "store" ? "Pickup" : "Deliver to"}</dt><dd>${esc(deliverTo)}</dd>
      </dl>
      ${itemsTable(o.items, o.fee, SP.orderTotal(o))}`;
    bootstrap.Modal.getOrCreateInstance($("#orderModal")).show();
  }

  function renderReceipts() {
    const list = state.receipts;
    $("#receiptRows").innerHTML = list.length ? list.map((r) => `
      <tr>
        <td>${esc(r.id)}</td><td>${esc(r.order)}</td><td class="num">${fmtDate(r.date)}</td>
        <td class="num">${Number(r.total).toFixed(2)}</td><td>${esc(r.method)}</td>
        <td><span class="pill ${r.status === "Paid" ? "paid" : "unpaid"}">${esc(r.status)}</span></td>
        <td><button type="button" class="btn-ghost-view" data-receipt="${esc(r.id)}">View</button></td>
      </tr>`).join("") : `<tr><td colspan="7"><div class="empty-state">${svg("receipt")}<h3>No receipts yet</h3><p>Receipts appear here after you place an order.</p></div></td></tr>`;
  }

  function openReceipt(id) {
    const r = state.receipts.find((x) => x.id === id);
    if (!r) return;
    const u = user();
    $("#receiptModalTitle").textContent = r.id;
    $("#receiptModalBody").innerHTML = `<div class="receipt-paper">
      <div class="r-head"><img src="images/logo.png" alt=""><b>Sta.fe Palards Store</b><small>Your Local Store, Now Just a Click Away!</small></div>
      <dl class="kv">
        <dt>Receipt #</dt><dd>${esc(r.id)}</dd><dt>Order #</dt><dd>${esc(r.order)}</dd>
        <dt>Date</dt><dd>${fmtDate(r.date)}</dd><dt>Customer</dt><dd>${esc(fullName(u))}</dd>
        <dt>Payment</dt><dd>${esc(r.method)}</dd><dt>Status</dt><dd><span class="pill ${r.status === "Paid" ? "paid" : "unpaid"}">${esc(r.status)}</span></dd>
      </dl>
      ${itemsTable(r.items, null, r.total)}
      <p class="text-center small mt-3 mb-0">Salamat sa pagbili! Thank you for shopping with us.</p></div>`;
    bootstrap.Modal.getOrCreateInstance($("#receiptModal")).show();
  }

  function renderAccount() {
    const u = user();
    $("#profName").textContent = fullName(u);
    $("#profEmail").textContent = u.email;
    $("#infoList").innerHTML = [["Full Name", fullName(u)], ["Email Address", u.email], ["Phone Number", u.phone], ["Address", u.address]]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("");
  }

  /* ---------------- Events ---------------- */
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-add],[data-qty],[data-remove],[data-cat],[data-tab],[data-order],[data-receipt],[data-toggle-pass],#placeOrder,#showAll,#clearSearch");
    if (!t || t.disabled) return;
    if (t.dataset.add) addToCart(t.dataset.add, t);
    else if (t.dataset.qty) {
      const line = state.cart.find((c) => c.id === t.dataset.qty);
      if (line) { line.qty = Math.max(1, line.qty + Number(t.dataset.d)); saveCart(); renderCart(); renderChrome(); paintIcons(); }
    } else if (t.dataset.remove) {
      const p = catalog.products.find((x) => x.id === t.dataset.remove);
      state.cart = state.cart.filter((c) => c.id !== t.dataset.remove); saveCart(); renderCart(); renderChrome(); paintIcons();
      toast(`${p ? p.name : "Item"} removed from cart`);
    } else if (t.dataset.cat) { productFilter = t.dataset.cat; searchTerm = ""; $("#searchInput").value = ""; }
    else if (t.dataset.tab) { orderTab = t.dataset.tab; renderOrders(); }
    else if (t.dataset.order) openOrder(t.dataset.order);
    else if (t.dataset.receipt) openReceipt(t.dataset.receipt);
    else if (t.dataset.togglePass) {
      const inp = document.getElementById(t.dataset.togglePass);
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      t.setAttribute("aria-label", show ? "Hide password" : "Show password");
      t.innerHTML = `<i data-icon="${show ? "eyeOff" : "eye"}"></i>`; paintIcons(t);
    } else if (t.id === "placeOrder") placeOrder(t);
    else if (t.id === "showAll" || t.id === "clearSearch") { productFilter = "All"; searchTerm = ""; $("#searchInput").value = ""; renderProducts(); paintIcons(); }
  });

  $("#categorySelect").addEventListener("change", (e) => { productFilter = e.target.value; renderProducts(); paintIcons(); });
  $("#payList").addEventListener("change", (e) => {
    if (e.target.name !== "pay") return;
    state.payment = e.target.value;
    lastLocalChange = Date.now();
    api("store", "prefs_save", { payment: state.payment }).catch((err) => handleError(err));
  });

  $("#searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    searchTerm = $("#searchInput").value;
    productFilter = "All";
    go("products");
  });
  $("#searchInput").addEventListener("input", (e) => {
    if (location.hash === "#products") { searchTerm = e.target.value; renderProducts(); paintIcons(); }
  });

  // Login (checked by the server; every try is saved in the login_logs table)
  $("#loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const id = $("#loginUser").value.trim();
    const pw = $("#loginPass").value;
    const err = $("#loginError");
    if (!id || !pw) return showError(err, "Enter your email or username and your password.");
    const btn = $("#loginForm button[type=submit]");
    busy(btn, true);
    api("store", "login", { id, password: pw })
      .then((boot) => {
        showError(err, "");
        apply(boot);
        $("#loginForm").reset();
        go("home");
        toast(`Welcome back, ${me.first}!`);
      })
      .catch((ex) => showError(err, ex.message))
      .finally(() => busy(btn, false));
  });

  // Register
  $("#registerForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = (id) => $("#" + id).value.trim();
    const err = $("#registerError");
    const f = { first: v("regFirst"), last: v("regLast"), email: v("regEmail").toLowerCase(), phone: v("regPhone"), address: v("regAddress"), password: $("#regPass").value };
    if (Object.values(f).some((x) => !x)) return showError(err, "Please fill in all fields marked with *.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return showError(err, "Enter a valid email address, like juan@email.com.");
    if (!/^\+?[\d\s-]{10,15}$/.test(f.phone)) return showError(err, "Enter a valid phone number with country code.");
    if (f.password.length < 8) return showError(err, "Your password needs at least 8 characters.");
    if (f.password !== $("#regPass2").value) return showError(err, "The two passwords don't match.");
    if (!$("#regTerms").checked) return showError(err, "Please agree to the Terms and Condition and Privacy Policy.");
    const btn = $("#registerForm button[type=submit]");
    busy(btn, true);
    api("store", "register", f)
      .then((boot) => {
        showError(err, "");
        apply(boot);
        $("#registerForm").reset();
        go("home");
        toast(`Account created. Welcome, ${me.first}!`);
      })
      .catch((ex) => showError(err, ex.message))
      .finally(() => busy(btn, false));
  });
  $("#googleBtn").addEventListener("click", () => {
    showError($("#registerError"), "Google sign-up is not set up yet. Please use the form above.");
  });

  $("#logoutBtn").addEventListener("click", () => {
    clearTimeout(cartTimer);
    api("store", "logout", {}).then((boot) => { apply(boot); go("login"); })
      .catch(() => { me = null; go("login"); });
  });

  // Profile edit
  $("#profileModal").addEventListener("show.bs.modal", () => {
    const u = user();
    $("#pfFirst").value = u.first; $("#pfLast").value = u.last; $("#pfEmail").value = u.email;
    $("#pfPhone").value = u.phone; $("#pfAddress").value = u.address; showError($("#profileError"), "");
  });
  $("#profileForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = { first: $("#pfFirst").value.trim(), last: $("#pfLast").value.trim(), email: $("#pfEmail").value.trim().toLowerCase(), phone: $("#pfPhone").value.trim(), address: $("#pfAddress").value.trim() };
    const err = $("#profileError");
    if (Object.values(f).some((x) => !x)) return showError(err, "All fields are required.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return showError(err, "Enter a valid email address.");
    const btn = $("#profileForm button[type=submit]");
    busy(btn, true);
    api("store", "profile_save", f)
      .then((boot) => { apply(boot); bootstrap.Modal.getInstance($("#profileModal")).hide(); route(); toast("Profile updated"); })
      .catch((ex) => handleError(ex, err))
      .finally(() => busy(btn, false));
  });

  // Address
  $("#addressModal").addEventListener("show.bs.modal", () => { $("#addrInput").value = user().address; });
  $("#addressForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const val = $("#addrInput").value.trim();
    if (!val) return;
    const btn = $("#addressForm button[type=submit]");
    busy(btn, true);
    api("store", "address_save", { address: val })
      .then((boot) => { apply(boot); bootstrap.Modal.getInstance($("#addressModal")).hide(); route(); toast("Delivery address saved"); })
      .catch((ex) => handleError(ex))
      .finally(() => busy(btn, false));
  });

  // Password
  $("#passwordModal").addEventListener("show.bs.modal", () => { $("#passwordForm").reset(); showError($("#passwordError"), ""); });
  $("#passwordForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const err = $("#passwordError");
    if ($("#pwNew").value.length < 8) return showError(err, "The new password needs at least 8 characters.");
    if ($("#pwNew").value !== $("#pwNew2").value) return showError(err, "The new passwords don't match.");
    const btn = $("#passwordForm button[type=submit]");
    busy(btn, true);
    api("store", "password_change", { current: $("#pwCurrent").value, new: $("#pwNew").value })
      .then(() => { bootstrap.Modal.getInstance($("#passwordModal")).hide(); toast("Password updated"); })
      .catch((ex) => handleError(ex, err))
      .finally(() => busy(btn, false));
  });

  // Notification settings
  $("#notifModal").addEventListener("show.bs.modal", () => {
    $("#nsOrder").checked = state.notifs.order; $("#nsPromo").checked = state.notifs.promo; $("#nsSms").checked = state.notifs.sms;
  });
  $("#saveNotif").addEventListener("click", () => {
    const notifs = { order: $("#nsOrder").checked, promo: $("#nsPromo").checked, sms: $("#nsSms").checked };
    state.notifs = notifs; renderChrome(); paintIcons();
    api("store", "prefs_save", { notifs }).then((boot) => { apply(boot); toast("Notification settings saved"); })
      .catch((ex) => handleError(ex));
  });

  /* ---------------- Live updates from the database ----------------
     Every few seconds the page asks the server for the latest data, so changes
     made by the admin (prices, new products, order status...) appear by themselves. */
  let polling = false;
  function poll(force) {
    if (polling) return;
    if (!force && (document.hidden || cartSaving > 0 || Date.now() - lastLocalChange < 2500)) return;
    polling = true;
    api("store", "bootstrap", {})
      .then((boot) => {
        if (!force && (cartSaving > 0 || Date.now() - lastLocalChange < 2500)) return; // a cart change happened meanwhile
        if (JSON.stringify(boot) === lastSig) return;
        const wasLoggedIn = !!me;
        apply(boot);
        if (wasLoggedIn && !me) { route(); toast("Your session ended. Please log in again.", true); return; }
        refresh();
      })
      .catch(() => { /* offline for a moment: try again next time */ })
      .finally(() => { polling = false; });
  }

  /* ---------------- Start ---------------- */
  api("store", "bootstrap", {})
    .then((boot) => {
      apply(boot);
      window.addEventListener("hashchange", () => { route(); if (me) poll(); }); // fresh data each time a page opens
      route();
      setInterval(poll, 4000);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(); });
    })
    .catch((err) => SP.fatal(err.message));
})();

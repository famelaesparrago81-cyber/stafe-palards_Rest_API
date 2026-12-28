/* Sta.fe Palards Store — admin panel logic.
   All data lives in the MySQL database and is changed through the FastAPI admin API,
   so every add / edit / delete here shows up for customers right away. */
(function () {
  "use strict";
  const SP = window.SP;
  const { svg, paintIcons, peso, esc, fmtDate, statusClass, STATUSES } = SP;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* ---------------- Data (from the database) ---------------- */
  let catalog = { categories: [], products: [], payments: [], settings: { deliveryFee: 0, announcement: "", banner: "images/banner.jpg" } };
  let state = { users: [], orders: [], receipts: [] };
  let logs = [];
  let adminInfo = null; // null = not logged in
  let lastSig = "";

  function apply(boot) {
    if (!boot) return;
    if (!boot.admin) { adminInfo = null; return; }
    adminInfo = boot.admin;
    catalog = boot.catalog;
    state = { users: boot.users || [], orders: boot.orders || [], receipts: boot.receipts || [] };
    logs = boot.logs || [];
    lastSig = JSON.stringify(boot);
  }

  // Sends one change to the server; the server answers with the fresh data.
  function run(action, payload, errorEl) {
    return SP.api("admin", action, payload || {})
      .then((boot) => { apply(boot); return true; })
      .catch((err) => {
        if (err.status === 401) { adminInfo = null; closeModals(); route(); toast("Please log in again.", true); return false; }
        if (errorEl) showError(errorEl, err.message); else toast(err.message, true);
        return false;
      });
  }

  const userById = (id) => state.users.find((u) => u.id === id) || null;
  const fullName = (u) => u ? (u.first + " " + u.last).trim() : "";
  const payName = (id) => { const p = catalog.payments.find((x) => x.id === id); return p ? p.name : id; };
  const orderCustomerName = (o) => fullName(userById(o.customerId)) || o.customerName || o.customer || "Unknown";
  const receiptCustomer = (r) => fullName(userById(r.customerId)) || r.customer || "—";
  const itemCount = (items) => items.reduce((s, i) => s + (Number(i.qty) || 0), 0);
  const catCount = (name) => catalog.products.filter((p) => p.cat === name).length;
  const imgOf = (src) => src || "images/logo.png";

  /* ---------------- UI helpers ---------------- */
  let toastObj;
  function toast(msg, isError) {
    $("#toastText").textContent = msg;
    $("#appToast").classList.toggle("toast-error", !!isError);
    toastObj = toastObj || bootstrap.Toast.getOrCreateInstance($("#appToast"), { delay: 2600 });
    toastObj.show();
  }
  function showError(el, msg) { el.textContent = msg; el.hidden = !msg; }
  function busy(btn, on) { if (btn) { btn.disabled = on; btn.classList.toggle("is-busy", on); } }
  const modal = (id) => bootstrap.Modal.getOrCreateInstance(document.getElementById(id));
  const closeModals = () => $$(".modal.show").forEach((m) => bootstrap.Modal.getInstance(m)?.hide());
  const modalOpen = () => !!$(".modal.show");

  let confirmAction = null;
  function confirmBox(title, text, yesLabel, onYes) {
    $("#confirmTitle").textContent = title;
    $("#confirmText").textContent = text;
    $("#confirmYes").textContent = yesLabel || "Delete";
    confirmAction = onYes;
    modal("confirmModal").show();
  }
  $("#confirmYes").addEventListener("click", () => {
    const fn = confirmAction; confirmAction = null;
    modal("confirmModal").hide();
    if (fn) fn();
  });

  // Reads a picked image and shrinks it before it is sent to the server
  function readImage(file, maxW, maxH, done) {
    if (!file) return;
    if (!/^image\//.test(file.type)) return done(null, "Please choose an image file (JPG, PNG or WebP).");
    if (file.size > 15 * 1024 * 1024) return done(null, "That image is too big. Please use one under 15 MB.");
    const fr = new FileReader();
    fr.onerror = () => done(null, "Could not read that file.");
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => done(null, "Could not open that image. Try a JPG or PNG.");
      img.onload = () => {
        const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        done(c.toDataURL("image/jpeg", 0.85));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function setPreview(box, src, cover) {
    const img = $("img", box), empty = $(".img-empty", box);
    if (src) { img.src = src; img.hidden = false; empty.hidden = true; }
    else { img.removeAttribute("src"); img.hidden = true; empty.hidden = false; }
    if (cover != null) box.classList.toggle("cover", !!cover);
  }

  /* ---------------- Routing ---------------- */
  const VIEWS = ["dashboard", "reports", "products", "inventory", "categories", "orders", "receipts", "customers", "logs", "settings", "backup"];
  const TITLES = { logs: "Login Logs", reports: "Reports", backup: "Backup & Restore" };
  const SEARCH_HINT = {
    dashboard: "Search orders..", reports: "Search orders or customers..", products: "Search products..", inventory: "Search inventory..", categories: "Search categories..",
    orders: "Search orders or customers..", receipts: "Search receipts..", customers: "Search customers..",
    logs: "Search name, email or IP..", settings: "Search..", backup: "Search.."
  };
  let view = "";
  let searchTerm = "";
  let pendingSearch = ""; // search to apply when the next page opens
  let orderTab = "All";
  let reportOrderTab = "All";
  let reportPeriod = "all";
  let reportFrom = "";
  let reportTo = "";
  let reportFilteredOrders = [];
  let reportPeriodLabel = "All time";
  let logTab = "All";
  let productCat = "All";
  const matches = (text) => !searchTerm.trim() || String(text).toLowerCase().includes(searchTerm.trim().toLowerCase());

  const renderers = { dashboard: renderDashboard, reports: renderReports, products: renderProducts, inventory: renderInventory, categories: renderCategories,
    orders: renderOrders, receipts: renderReceipts, customers: renderCustomers, logs: renderLogs, settings: renderSettings, backup: renderBackup };

  function route() {
    let v = (location.hash || "").replace("#", "");
    const loggedIn = !!adminInfo;
    if (!loggedIn) v = "login";
    else if (!VIEWS.includes(v)) v = "dashboard";
    if (v !== view) { searchTerm = pendingSearch; $("#searchInput").value = pendingSearch; }
    pendingSearch = "";
    view = v;

    $("#view-login").hidden = v !== "login";
    $("#appShell").hidden = v === "login";
    VIEWS.forEach((name) => { $("#view-" + name).hidden = name !== v; });
    $$(".side-nav a").forEach((a) => {
      const active = a.dataset.nav === v;
      a.classList.toggle("active", active);
      if (active) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    const oc = bootstrap.Offcanvas.getInstance($("#sidebar"));
    if (oc) oc.hide();

    if (loggedIn) {
      $("#searchInput").placeholder = SEARCH_HINT[v] || "Search..";
      $("#searchForm").style.visibility = ["settings", "backup"].includes(v) ? "hidden" : "";
      renderers[v]();
      renderChrome();
    }
    const title = v === "login" ? "Admin Login" : (TITLES[v] || v.charAt(0).toUpperCase() + v.slice(1));
    document.title = title + " · Sta.fe Palards Admin";
    window.scrollTo(0, 0);
    paintIcons();
  }
  const go = (v) => { if (location.hash === "#" + v) route(); else location.hash = v; };

  // Redraw the open page in place (keeps scroll position and form inputs)
  function refresh() {
    if (!adminInfo || view === "login") return;
    if (view === "settings") renderPayments(); else if (view !== "backup") renderers[view]();
    renderChrome();
    paintIcons();
  }

  function renderChrome() {
    $("#hiName").textContent = adminInfo ? adminInfo.username : "Admin";
    const pending = state.orders.filter((o) => o.status === "Pending");
    const badge = $("#navPending");
    badge.textContent = pending.length; badge.hidden = pending.length === 0;
    $("#bellDot").hidden = pending.length === 0;
    $("#notifMenu").innerHTML = pending.length
      ? '<h6 class="dropdown-header">New orders waiting</h6>' + pending.slice(0, 6).map((o) =>
        `<a href="#orders" class="notif-item text-decoration-none text-reset" data-open-order="${esc(o.id)}"><i data-icon="clipboard"></i><div>${esc(o.id)} from ${esc(orderCustomerName(o))}<small>${fmtDate(o.date)} · ${peso(SP.orderTotal(o))}</small></div></a>`).join("")
      : '<div class="notif-item">No pending orders. All caught up.</div>';
  }

  function topOrderedProducts(limit) {
    const products = new Map();
    state.orders.forEach((order) => {
      (order.items || []).forEach((item) => {
        const qty = Number(item.qty) || 0;
        if (qty <= 0) return;
        const key = String(item.id || item.name || "unknown");
        const product = products.get(key) || { name: item.name || "Unknown product", qty: 0 };
        product.qty += qty;
        products.set(key, product);
      });
    });
    return Array.from(products.values())
      .sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name))
      .slice(0, limit);
  }

  function chartCeiling(value) {
    if (!(value > 0)) return 1;
    const magnitude = 10 ** Math.floor(Math.log10(value));
    const normalized = value / magnitude;
    return (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * magnitude;
  }

  /* ---------------- Dashboard ---------------- */
  function renderDashboard() {
    const paid = state.receipts.filter((r) => r.status === "Paid").reduce((s, r) => s + (Number(r.total) || 0), 0);
    const pending = state.orders.filter((o) => o.status === "Pending").length;
    const today = SP.todayISO();
    const loginsToday = logs.filter((l) => l.status === "success" && String(l.time).slice(0, 10) === today).length;
    const stats = [
      { icon: "coins", value: peso(paid), label: "Total sales (paid receipts)", href: "#receipts" },
      { icon: "clipboard", value: state.orders.length, label: `Orders · ${pending} pending`, href: "#orders" },
      { icon: "users", value: state.users.length, label: `Customers · ${loginsToday} login${loginsToday === 1 ? "" : "s"} today`, href: "#customers" },
      { icon: "bag", value: `${catalog.products.filter((p) => p.active && p.stock > 0).length} / ${catalog.products.length}`, label: "Products in stock", href: "#inventory" }
    ];
    $("#statGrid").innerHTML = stats.map((s) => `<a class="stat-card" href="${s.href}"><span class="s-ic">${svg(s.icon)}</span><div><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div></a>`).join("");

    const recent = state.orders.filter((o) => matches(o.id + " " + orderCustomerName(o))).slice(0, 6);
    $("#recentOrders").innerHTML = recent.length ? recent.map((o) => `
      <div class="mini-row">
        <div><span class="o-id">${esc(o.id)}</span><small>${esc(orderCustomerName(o))} · ${fmtDate(o.date)}</small></div>
        <span class="status ${statusClass(o.status)}">${esc(o.status)}</span>
        <button type="button" class="act" data-open-order="${esc(o.id)}">${peso(SP.orderTotal(o))}</button>
      </div>`).join("") : `<div class="p-box"><div class="empty-state">${svg("clipboard")}<h3>No orders yet</h3><p>New customer orders will show up here.</p></div></div>`;

    const max = Math.max(1, ...STATUSES.map((s) => state.orders.filter((o) => o.status === s).length));
    $("#statusBars").innerHTML = STATUSES.map((s) => {
      const n = state.orders.filter((o) => o.status === s).length;
      return `<div><div class="bar-label"><span>${esc(s)}</span><span>${n}</span></div><div class="bar" role="progressbar" aria-label="${esc(s)} orders" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${n}"><span style="width:${(n / max) * 100}%"></span></div></div>`;
    }).join("");

    const now = new Date();
    const salesByMonth = [];
    for (let offset = 5; offset >= 0; offset--) {
      const month = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
      const total = state.receipts.reduce((sum, receipt) =>
        receipt.status === "Paid" && String(receipt.date || "").slice(0, 7) === key
          ? sum + (Number(receipt.total) || 0)
          : sum, 0);
      salesByMonth.push({
        label: month.toLocaleDateString("en-US", { month: "short", year: "numeric" }),
        axisLabel: `${month.toLocaleDateString("en-US", { month: "short" })} '${String(month.getFullYear()).slice(-2)}`,
        total
      });
    }
    const salesScale = chartCeiling(Math.max(0, ...salesByMonth.map((month) => month.total)));
    const salesPlot = { left: 70, right: 690, top: 24, bottom: 242 };
    const salesPoints = salesByMonth.map((month, index) => ({
      ...month,
      x: salesPlot.left + index * (salesPlot.right - salesPlot.left) / (salesByMonth.length - 1),
      y: salesPlot.bottom - (month.total / salesScale) * (salesPlot.bottom - salesPlot.top)
    }));
    const salesTicks = Array.from({ length: 5 }, (_, index) => salesScale * index / 4);
    const salesGrid = salesTicks.map((tick, index) => {
      const y = salesPlot.bottom - index * (salesPlot.bottom - salesPlot.top) / 4;
      const label = salesScale < 10 ? peso(tick) : `₱\u00a0${Math.round(tick).toLocaleString()}`;
      return `<line x1="${salesPlot.left}" y1="${y}" x2="${salesPlot.right}" y2="${y}" class="chart-gridline"/>
        <text x="${salesPlot.left - 10}" y="${y + 4}" text-anchor="end" class="chart-axis-label">${esc(label)}</text>`;
    }).join("");
    const salesLine = salesPoints.map((point) => `${point.x},${point.y}`).join(" ");
    const salesArea = `M ${salesPoints[0].x} ${salesPlot.bottom} L ${salesPoints.map((point) => `${point.x} ${point.y}`).join(" L ")} L ${salesPoints[salesPoints.length - 1].x} ${salesPlot.bottom} Z`;
    const salesDescription = salesByMonth.map((month) => `${month.label}: ${peso(month.total)}`).join(", ");
    $("#salesChart").innerHTML = `
      <svg class="dashboard-chart" viewBox="0 0 720 300" role="img" aria-labelledby="salesChartTitle salesChartDesc">
        <title id="salesChartTitle">Paid sales by month</title>
        <desc id="salesChartDesc">Paid receipt totals for the last six months: ${esc(salesDescription)}.</desc>
        ${salesGrid}
        <path d="${salesArea}" class="chart-area"/>
        <polyline points="${salesLine}" class="chart-line"/>
        ${salesPoints.map((point) => {
          return `<text x="${point.x}" y="278" text-anchor="middle" class="chart-axis-label">${esc(point.axisLabel)}</text>
            <circle cx="${point.x}" cy="${point.y}" r="5" class="chart-point"><title>${esc(point.label)}: ${esc(peso(point.total))}</title></circle>`;
        }).join("")}
      </svg>`;

    const topProducts = topOrderedProducts(5);
    $("#productChart").innerHTML = topProducts.length
      ? (() => {
        const maxQty = chartCeiling(Math.max(...topProducts.map((product) => product.qty)));
        const plot = { left: 160, right: 625, top: 26, rowHeight: 42 };
        const height = plot.top + topProducts.length * plot.rowHeight + 42;
        const tickCount = Math.min(5, maxQty + 1);
        const ticks = Array.from({ length: tickCount }, (_, index) => maxQty * index / (tickCount - 1));
        const grid = ticks.map((tick, index) => {
          const x = plot.left + index * (plot.right - plot.left) / 4;
          return `<line x1="${x}" y1="${plot.top - 8}" x2="${x}" y2="${height - 38}" class="chart-gridline"/>
            <text x="${x}" y="${height - 12}" text-anchor="middle" class="chart-axis-label">${Math.round(tick).toLocaleString()}</text>`;
        }).join("");
        const bars = topProducts.map((product, index) => {
          const y = plot.top + index * plot.rowHeight;
          const width = product.qty / maxQty * (plot.right - plot.left);
          const label = product.name.length > 19 ? product.name.slice(0, 16) + "..." : product.name;
          return `<text x="0" y="${y + 16}" class="chart-axis-label" title="${esc(product.name)}">${esc(label)}</text>
            <rect x="${plot.left}" y="${y}" width="${width}" height="22" rx="6" class="chart-bar">
              <title>${esc(product.name)}: ${product.qty.toLocaleString()} units ordered</title>
            </rect>
            <text x="${plot.right + 8}" y="${y + 16}" class="chart-axis-label">${product.qty.toLocaleString()}</text>`;
        }).join("");
        return `<svg class="dashboard-chart product-chart" viewBox="0 0 680 ${height}" role="img" aria-labelledby="productChartTitle productChartDesc">
          <title id="productChartTitle">Top products by units ordered</title>
          <desc id="productChartDesc">${topProducts.map((product) => `${product.name}: ${product.qty} units`).map(esc).join(", ")}.</desc>
          ${grid}${bars}
        </svg>`;
      })()
      : '<div class="empty-state"><h3>No product orders yet</h3><p>Products will appear after customers place orders.</p></div>';
  }

  function renderReports() {
    $("#reportRange").value = reportPeriod;
    $("#reportFrom").value = reportFrom;
    $("#reportTo").value = reportTo;
    $("#reportCustomDates").hidden = reportPeriod !== "custom";

    const today = SP.todayISO();
    const from = reportPeriod === "today" ? today
      : reportPeriod === "month" ? today.slice(0, 7) + "-01"
        : reportPeriod === "custom" ? reportFrom : "";
    const to = reportPeriod === "today" || reportPeriod === "month" ? today
      : reportPeriod === "custom" ? reportTo : "";
    reportPeriodLabel = reportPeriod === "all" ? "All time"
      : reportPeriod === "today" ? `Today (${today})`
        : reportPeriod === "month" ? `This month (${today.slice(0, 7)})`
          : `${from || "Any date"} to ${to || "Any date"}`;
    const rangeError = reportPeriod === "custom" && !from && !to
      ? "Choose a start date or end date for a custom report."
      : from && to && from > to ? "The start date must be on or before the end date." : "";
    showError($("#reportRangeError"), rangeError);

    const inPeriod = (date) => {
      if (!from && !to) return true;
      const day = String(date || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
      return (!from || day >= from) && (!to || day <= to);
    };
    const orders = rangeError ? [] : state.orders.filter((order) => inPeriod(order.date));
    reportFilteredOrders = orders;
    const paidSales = rangeError ? 0 : state.receipts
      .filter((receipt) => receipt.status === "Paid" && inPeriod(receipt.date))
      .reduce((sum, receipt) => sum + (Number(receipt.total) || 0), 0);
    const metrics = [
      { icon: "clipboard", value: orders.length.toLocaleString(), label: "Orders in period" },
      { icon: "coins", value: peso(paidSales), label: "Paid sales in period" },
      { icon: "alert", value: orders.filter((order) => order.status === "Pending").length.toLocaleString(), label: "Pending orders" },
      { icon: "check", value: orders.filter((order) => order.status === "Delivered").length.toLocaleString(), label: "Delivered orders" }
    ];
    $("#reportStats").innerHTML = metrics.map((metric) => `
      <div class="stat-card">
        <span class="s-ic">${svg(metric.icon)}</span>
        <div><b>${esc(metric.value)}</b><span>${esc(metric.label)}</span></div>
      </div>`).join("");

    renderOrderList("#reportOrderTabs", "#reportOrderRows", reportOrderTab, orders);
  }

  /* ---------------- Print Orders Slip ----------------
     A receipt-style slip (logo header + Order, Customer, Date, Total).
     "Print Orders Slip" under "Hi, admin" opens a preview; "Print" prints only the slip. */
  let slipOrderSource = null;
  let slipPeriodLabel = "";
  let slipCustomers = [];
  const slipCustomerKey = (order) => order.customerId != null
    ? `customer:${order.customerId}`
    : String(order.customer || "").trim()
      ? `email:${String(order.customer).trim().toLowerCase()}`
      : `order:${order.id}`;
  function slipCustomerList(orders) {
    const customers = new Map();
    orders.forEach((order) => {
      const key = slipCustomerKey(order);
      const customer = customers.get(key) || {
        key,
        name: orderCustomerName(order),
        email: String(order.customer || "").trim(),
        count: 0
      };
      customer.count += 1;
      customers.set(key, customer);
    });
    return Array.from(customers.values()).sort((a, b) => a.name.localeCompare(b.name) || a.email.localeCompare(b.email));
  }
  function renderSlipStatusOptions() {
    const selectedStatus = $("#slipStatus").value || "All";
    const selectedCustomer = $("#slipCustomer").value || "All";
    const source = (slipOrderSource || state.orders).filter((order) =>
      selectedCustomer === "All" || slipCustomerKey(order) === selectedCustomer);
    $("#slipStatus").innerHTML = ["All"].concat(STATUSES).map((status) => {
      const count = status === "All" ? source.length : source.filter((order) => order.status === status).length;
      return `<option value="${esc(status)}">${status === "All" ? "All statuses" : esc(status)} (${count})</option>`;
    }).join("");
    $("#slipStatus").value = selectedStatus;
  }
  function slipOrders() {
    const status = $("#slipStatus").value || "All";
    const customer = $("#slipCustomer").value || "All";
    return (slipOrderSource || state.orders)
      .filter((order) => (status === "All" || order.status === status) &&
        (customer === "All" || slipCustomerKey(order) === customer))
      .slice()
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
  }
  const slipDate = (iso) => {
    const d = new Date(String(iso || "").slice(0, 10) + "T00:00:00");
    return isNaN(d) ? esc(iso || "—") : d.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "2-digit" });
  };
  function slipHTML() {
    const status = $("#slipStatus").value || "All";
    const customerKey = $("#slipCustomer").value || "All";
    const customer = slipCustomers.find((item) => item.key === customerKey);
    const orders = slipOrders();
    const ordersLabel = status === "All" ? (slipPeriodLabel || "All orders")
      : `${status}${slipPeriodLabel ? ` · ${slipPeriodLabel}` : ""}`;
    const customerLabel = customer ? `${customer.name}${customer.email ? ` · ${customer.email}` : ""}` : "All customers";
    const grand = orders.reduce((s, o) => s + SP.orderTotal(o), 0);
    const now = new Date();
    const printed = now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) + " " +
      now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    const rows = orders.length ? orders.map((o) => `
        <tr>
          <td class="s-order">${esc(o.id)}</td>
          <td class="s-cust">${esc(orderCustomerName(o))}</td>
          <td class="s-date">${slipDate(o.date)}</td>
          <td class="s-total">${peso(SP.orderTotal(o))}</td>
        </tr>`).join("")
      : '<tr><td colspan="4" class="s-empty">No orders match the selected customer and status.</td></tr>';
    return `<div class="slip">
      <div class="slip-head">
        <img src="images/logo.png" alt="Sta.fe Palards Store logo" class="slip-logo">
        <div class="slip-name">Sta.fe Palards</div>
        <div class="slip-store">STORE</div>
        <div class="slip-title">ORDERS SLIP</div>
      </div>
      <div class="slip-meta">
        <div><span>Printed:</span><span>${esc(printed)}</span></div>
        <div><span>Printed by:</span><span>${esc(adminInfo ? adminInfo.username : "admin")}</span></div>
        <div><span>Customer:</span><span>${esc(customerLabel)}</span></div>
        <div><span>Orders:</span><span>${esc(ordersLabel)}</span></div>
      </div>
      <table class="slip-table">
        <thead><tr><th class="s-order">Order</th><th class="s-cust">Customer</th><th class="s-date">Date</th><th class="s-total">Total</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="slip-sum">
        <div><span>No. of orders</span><b>${orders.length}</b></div>
        <div class="slip-grand"><span>GRAND TOTAL</span><b>${peso(grand)}</b></div>
      </div>
      <div class="slip-foot">
        <div>Thank you!</div>
        <div>*** END OF SLIP ***</div>
      </div>
    </div>`;
  }
  function renderSlip() { $("#slipPreview").innerHTML = slipHTML(); }
  function openSlip(fromReport) {
    slipOrderSource = fromReport ? reportFilteredOrders : null;
    slipPeriodLabel = fromReport ? reportPeriodLabel : "";
    const source = slipOrderSource || state.orders;
    const customerSelect = $("#slipCustomer");
    const keepCustomer = customerSelect.value || "All";
    slipCustomers = slipCustomerList(source);
    customerSelect.innerHTML = `<option value="All">All customers (${slipCustomers.length})</option>` + slipCustomers.map((customer) => {
      const identity = customer.email ? ` · ${customer.email}` : "";
      return `<option value="${esc(customer.key)}">${esc(customer.name + identity)} (${customer.count} ${customer.count === 1 ? "order" : "orders"})</option>`;
    }).join("");
    customerSelect.disabled = slipCustomers.length === 0;
    customerSelect.value = slipCustomers.some((customer) => customer.key === keepCustomer) ? keepCustomer : "All";
    renderSlipStatusOptions();
    renderSlip();
    modal("slipModal").show();
  }
  function printSlip() {
    const area = $("#printArea");
    area.innerHTML = slipHTML();
    const go = () => {
      document.body.classList.add("printing-slip");
      window.print();
    };
    // wait for the logo to load so it shows on paper
    const img = $("img", area);
    if (img && !img.complete) { img.onload = img.onerror = go; } else go();
  }
  window.addEventListener("afterprint", () => {
    document.body.classList.remove("printing-slip");
    $("#printArea").innerHTML = "";
  });
  $("#slipCustomer").addEventListener("change", () => { renderSlipStatusOptions(); renderSlip(); });
  $("#slipStatus").addEventListener("change", renderSlip);
  $("#slipPrintBtn").addEventListener("click", printSlip);
  document.addEventListener("click", (e) => {
    const button = e.target.closest("[data-print-slip]");
    if (!button) return;
    if (!adminInfo) return;
    openSlip(!!button.closest("[data-report-print-slip]"));
  });

  /* ---------------- Products ---------------- */
  function renderProducts() {
    if (productCat !== "All" && productCat !== "__none" && !catalog.categories.some((c) => c.name === productCat)) productCat = "All";
    const orphan = catalog.products.some((p) => !catalog.categories.some((c) => c.name === p.cat));
    $("#adCatFilter").innerHTML = ['<option value="All">All Categories</option>']
      .concat(catalog.categories.map((c) => `<option value="${esc(c.name)}">${esc(c.name)} (${catCount(c.name)})</option>`))
      .concat(orphan ? ['<option value="__none">No category</option>'] : []).join("");
    $("#adCatFilter").value = productCat;

    const list = catalog.products.filter((p) => {
      const hasCat = catalog.categories.some((c) => c.name === p.cat);
      const catOk = productCat === "All" || (productCat === "__none" ? !hasCat : p.cat === productCat);
      return catOk && matches(p.name + " " + p.desc + " " + p.cat);
    });
    $("#productRows").innerHTML = list.length ? list.map((p) => {
      const hasCat = catalog.categories.some((c) => c.name === p.cat);
      return `<tr>
        <td><div class="prod-cell"><div class="thumb${p.cover ? " cover" : ""}"><img src="${esc(imgOf(p.img))}" alt=""></div>
          <div>${esc(p.name)}${p.active ? "" : '<span class="tag-hidden">Hidden</span>'}<small>${esc(p.desc)}</small></div></div></td>
        <td>${hasCat ? esc(p.cat) : '<span class="tag-hidden">No category</span>'}</td>
        <td class="num">${peso(p.price)}</td>
        <td class="num">${Number(p.stock)} ${Number(p.stock) === 1 ? "unit" : "units"}</td>
        <td><label class="form-check form-switch"><input class="form-check-input" type="checkbox" data-toggle-active="${esc(p.id)}"${p.active ? " checked" : ""} aria-label="Listed: ${esc(p.name)}"></label></td>
        <td><label class="form-check form-switch"><input class="form-check-input" type="checkbox" data-toggle-popular="${esc(p.id)}"${p.popular ? " checked" : ""} aria-label="Popular: ${esc(p.name)}"></label></td>
        <td><div class="row-actions">
          <button type="button" class="act" data-edit-product="${esc(p.id)}">${svg("pencil")} Edit</button>
          <button type="button" class="act danger" data-del-product="${esc(p.id)}" aria-label="Delete ${esc(p.name)}">${svg("trash")}</button>
        </div></td>
      </tr>`;
    }).join("") : `<tr><td colspan="7" class="empty-cell"><div class="empty-state">${svg("bag")}<h3>No products found</h3>
        <p>${searchTerm ? "Try another word." : "Click “Add Product” to add your first one."}</p></div></td></tr>`;
  }

  function renderInventory() {
    const list = catalog.products.filter((p) => matches(p.name + " " + p.desc + " " + p.cat));
    $("#inventoryRows").innerHTML = list.length ? list.map((p) => {
      const inStock = Number(p.stock) > 0;
      const hasCat = catalog.categories.some((c) => c.name === p.cat);
      return `<tr>
        <td><div class="prod-cell"><div class="thumb${p.cover ? " cover" : ""}"><img src="${esc(imgOf(p.img))}" alt=""></div>
          <div>${esc(p.name)}${p.active ? "" : '<span class="tag-hidden">Hidden</span>'}<small>${esc(p.desc)}</small></div></div></td>
        <td>${hasCat ? esc(p.cat) : '<span class="tag-hidden">No category</span>'}</td>
        <td><input class="form-control inventory-stock-input" type="number" min="0" max="2147483647" step="1" value="${Number(p.stock)}" data-stock-input="${esc(p.id)}" aria-label="Available quantity for ${esc(p.name)}"></td>
        <td class="text-center"><span class="status ${inStock ? "delivered" : "pending"}">${inStock ? "In Stock" : "Out of Stock"}</span></td>
        <td><div class="row-actions"><button type="button" class="act" data-save-stock="${esc(p.id)}">Save quantity</button></div></td>
      </tr>`;
    }).join("") : `<tr><td colspan="5" class="empty-cell"><div class="empty-state">${svg("package")}<h3>No products found</h3>
        <p>${searchTerm ? "Try another word." : "Products added in Products will appear here."}</p></div></td></tr>`;
  }

  function saveInventoryStock(id, btn) {
    const input = Array.from($("#inventoryRows").querySelectorAll("[data-stock-input]"))
      .find((el) => el.dataset.stockInput === id);
    const p = catalog.products.find((product) => product.id === id);
    if (!input || !p) return;
    const value = input.value.trim();
    const stock = Number(value);
    if (!/^\d+$/.test(value) || !Number.isInteger(stock) || stock > 2147483647) {
      toast("Enter a whole stock quantity from 0 to 2,147,483,647.", true);
      return;
    }
    busy(btn, true);
    run("inventory_update", { id, stock }).then((ok) => {
      busy(btn, false);
      if (!ok) return;
      refresh();
      toast(`“${p.name}” stock updated to ${stock}`);
    });
  }

  let editingProduct = null;
  let productImg = "";
  function openProduct(id) {
    const p = id ? catalog.products.find((x) => x.id === id) : null;
    if (id && !p) return;
    if (!catalog.categories.length) { toast("Add a category first, then add products to it.", true); go("categories"); return; }
    editingProduct = p ? p.id : null;
    $("#productModalTitle").textContent = p ? "Edit Product" : "Add Product";
    $("#pName").value = p ? p.name : "";
    $("#pDesc").value = p ? p.desc : "";
    $("#pPrice").value = p ? p.price : "";
    $("#pStock").value = p ? p.stock : 0;
    $("#pCat").innerHTML = catalog.categories.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join("");
    $("#pCat").value = p && catalog.categories.some((c) => c.name === p.cat) ? p.cat
      : (productCat !== "All" && productCat !== "__none" ? productCat : catalog.categories[0].name);
    $("#pActive").checked = p ? p.active : true;
    $("#pPopular").checked = p ? p.popular : false;
    $("#pCover").checked = p ? p.cover : false;
    productImg = p ? p.img : "";
    $("#pImgFile").value = "";
    setPreview($("#pImgPreview"), productImg, $("#pCover").checked);
    showError($("#productError"), "");
    modal("productModal").show();
  }
  $("#pImgFile").addEventListener("change", (e) => {
    readImage(e.target.files[0], 800, 800, (url, err) => {
      if (err) return showError($("#productError"), err);
      showError($("#productError"), "");
      productImg = url; setPreview($("#pImgPreview"), url);
    });
  });
  $("#pImgClear").addEventListener("click", () => { productImg = ""; $("#pImgFile").value = ""; setPreview($("#pImgPreview"), ""); });
  $("#pCover").addEventListener("change", (e) => $("#pImgPreview").classList.toggle("cover", e.target.checked));

  $("#productForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const err = $("#productError");
    const name = $("#pName").value.trim().replace(/\s+/g, " ");
    const priceText = $("#pPrice").value.trim();
    const price = Number(priceText);
    const stockText = $("#pStock").value.trim();
    const stock = Number(stockText);
    if (!name) return showError(err, "Please enter the product name.");
    if (priceText === "" || !isFinite(price) || price < 0) return showError(err, "Please enter a valid price (0 or more).");
    if (stockText === "" || !Number.isInteger(stock) || stock < 0 || stock > 2147483647) return showError(err, "Enter a whole inventory quantity from 0 to 2,147,483,647.");
    if (!$("#pCat").value) return showError(err, "Please choose a category.");
    const wasEditing = editingProduct;
    const btn = $("#productForm button[type=submit]");
    busy(btn, true);
    run("product_save", {
      id: editingProduct || "", name, desc: $("#pDesc").value.trim(), price, stock, cat: $("#pCat").value, img: productImg,
      cover: $("#pCover").checked, active: $("#pActive").checked, popular: $("#pPopular").checked
    }, err).then((ok) => {
      busy(btn, false);
      if (!ok) return;
      modal("productModal").hide();
      refresh();
      toast(wasEditing ? `“${name}” updated` : `“${name}” added to the store`);
    });
  });

  function deleteProduct(id) {
    const p = catalog.products.find((x) => x.id === id);
    if (!p) return;
    confirmBox("Delete product?", `“${p.name}” will be removed from the store and from customers' carts. Past orders keep their details.`, "Delete", () => {
      run("product_delete", { id }).then((ok) => { if (ok) { refresh(); toast(`“${p.name}” deleted`); } });
    });
  }

  /* ---------------- Categories ---------------- */
  function renderCategories() {
    const list = catalog.categories.map((c, i) => ({ c, i })).filter(({ c }) => matches(c.name));
    const last = catalog.categories.length - 1;
    const arrow = (deg) => svg("arrowLeft").replace('class="ic"', `class="ic" style="transform:rotate(${deg}deg)"`);
    $("#categoryRows").innerHTML = list.length ? list.map(({ c, i }) => `<tr>
        <td><div class="prod-cell"><div class="cat-thumb">${c.img ? `<img src="${esc(c.img)}" alt="">` : svg("grid")}</div>${esc(c.name)}</div></td>
        <td class="num">${catCount(c.name)}</td>
        <td class="text-center"><div class="row-actions justify-content-center">
          <button type="button" class="act" data-move-cat="${i}" data-d="-1"${i === 0 ? " disabled" : ""} aria-label="Move ${esc(c.name)} up">${arrow(90)}</button>
          <button type="button" class="act" data-move-cat="${i}" data-d="1"${i === last ? " disabled" : ""} aria-label="Move ${esc(c.name)} down">${arrow(-90)}</button>
        </div></td>
        <td><div class="row-actions">
          <button type="button" class="act" data-edit-cat="${i}">${svg("pencil")} Edit</button>
          <button type="button" class="act danger" data-del-cat="${i}" aria-label="Delete ${esc(c.name)}">${svg("trash")}</button>
        </div></td>
      </tr>`).join("") : `<tr><td colspan="4" class="empty-cell"><div class="empty-state">${svg("grid")}<h3>No categories found</h3>
      <p>${searchTerm ? "Try another word." : "Click “Add Category” to add one."}</p></div></td></tr>`;
  }

  let editingCat = null; // original name
  let catImg = "";
  function openCategory(index) {
    const c = index != null ? catalog.categories[index] : null;
    editingCat = c ? c.name : null;
    $("#categoryModalTitle").textContent = c ? "Edit Category" : "Add Category";
    $("#cName").value = c ? c.name : "";
    catImg = c ? c.img : "";
    $("#cImgFile").value = "";
    setPreview($("#cImgPreview"), catImg);
    showError($("#categoryError"), "");
    modal("categoryModal").show();
  }
  $("#cImgFile").addEventListener("change", (e) => {
    readImage(e.target.files[0], 400, 400, (url, err) => {
      if (err) return showError($("#categoryError"), err);
      showError($("#categoryError"), "");
      catImg = url; setPreview($("#cImgPreview"), url);
    });
  });
  $("#cImgClear").addEventListener("click", () => { catImg = ""; $("#cImgFile").value = ""; setPreview($("#cImgPreview"), ""); });

  $("#categoryForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const err = $("#categoryError");
    const name = $("#cName").value.trim().replace(/\s+/g, " ");
    if (!name) return showError(err, "Please enter the category name.");
    const wasEditing = editingCat;
    const btn = $("#categoryForm button[type=submit]");
    busy(btn, true);
    run("category_save", { original: editingCat || "", name, img: catImg }, err).then((ok) => {
      busy(btn, false);
      if (!ok) return;
      if (productCat === wasEditing) productCat = name;
      modal("categoryModal").hide();
      refresh();
      toast(wasEditing ? `Category “${name}” updated` : `Category “${name}” added`);
    });
  });

  function deleteCategory(index) {
    const c = catalog.categories[index];
    if (!c) return;
    const n = catCount(c.name);
    if (n > 0) {
      toast(`“${c.name}” still has ${n} product${n === 1 ? "" : "s"}. Move or delete ${n === 1 ? "it" : "them"} first.`, true);
      return;
    }
    confirmBox("Delete category?", `“${c.name}” will be removed from the customer home page.`, "Delete", () => {
      run("category_delete", { name: c.name }).then((ok) => { if (ok) { refresh(); toast(`Category “${c.name}” deleted`); } });
    });
  }
  function moveCategory(index, d) {
    const c = catalog.categories[index];
    if (c) run("category_move", { name: c.name, d }).then(() => refresh());
  }

  /* ---------------- Orders ---------------- */
  const statusSelect = (o, attr) => `<select class="form-select status-select ${statusClass(o.status)}" ${attr}="${esc(o.id)}" aria-label="Status of ${esc(o.id)}">
      ${STATUSES.map((s) => `<option${s === o.status ? " selected" : ""}>${s}</option>`).join("")}</select>`;

  function renderOrderList(tabsSelector, rowsSelector, selectedTab, orders) {
    orders = orders || state.orders;
    $(tabsSelector).innerHTML = ["All"].concat(STATUSES).map((s) => {
      const c = s === "All" ? orders.length : orders.filter((o) => o.status === s).length;
      return `<button type="button" role="tab" aria-selected="${s === selectedTab}" class="${s === selectedTab ? "active" : ""}" data-tab="${s}">${s}<span class="count">(${c})</span></button>`;
    }).join("");
    const list = orders.filter((o) => (selectedTab === "All" || o.status === selectedTab) &&
      matches(o.id + " " + orderCustomerName(o) + " " + o.customer + " " + payName(o.payment)));
    $(rowsSelector).innerHTML = list.length ? list.map((o) => {
      const n = itemCount(o.items);
      return `<tr>
        <td><b>${esc(o.id)}</b><br><small class="text-secondary">${n} ${n === 1 ? "item" : "items"}</small></td>
        <td>${esc(orderCustomerName(o))}<br><small class="text-secondary">${esc(o.customer)}</small></td>
        <td class="num">${fmtDate(o.date)}</td>
        <td class="num">${peso(SP.orderTotal(o))}</td>
        <td>${esc(payName(o.payment))}</td>
        <td>${statusSelect(o, "data-order-status")}</td>
        <td><div class="row-actions">
          <button type="button" class="act" data-open-order="${esc(o.id)}">${svg("eye")} View</button>
          <button type="button" class="act danger" data-del-order="${esc(o.id)}" aria-label="Delete ${esc(o.id)}">${svg("trash")}</button>
        </div></td>
      </tr>`;
    }).join("") : `<tr><td colspan="7" class="empty-cell"><div class="empty-state">${svg("clipboard")}<h3>No orders here</h3><p>${searchTerm ? "Try another word." : "Orders with this status will appear here."}</p></div></td></tr>`;
  }

  function renderOrders() {
    renderOrderList("#orderTabs", "#orderRows", orderTab);
  }

  function setOrderStatus(id, status) {
    if (!STATUSES.includes(status)) return;
    const before = state.receipts.filter((r) => r.order === id && r.status !== "Paid").length;
    run("order_status", { id, status }).then((ok) => {
      refresh();
      if ($("#orderModal").classList.contains("show") && $("#orderModalTitle").textContent === id) openOrder(id);
      if (ok) toast(`${id} is now “${status}”${status === "Delivered" && before ? " · receipt marked Paid" : ""}`);
    });
  }

  function itemsTable(items, fee, total) {
    const sub = SP.itemsSubtotal(items);
    return `<table class="mini-table"><thead><tr><th>Item</th><th class="r">Price</th><th class="r">Qty</th><th class="r">Amount</th></tr></thead>
      <tbody>${items.map((i) => `<tr><td>${esc(i.name)}</td><td class="r">${peso(i.price)}</td><td class="r">${i.qty}</td><td class="r">${peso(i.price * i.qty)}</td></tr>`).join("")}</tbody>
      <tfoot>${fee != null ? `<tr><td colspan="3">Subtotal</td><td class="r">${peso(sub)}</td></tr><tr><td colspan="3">Delivery Fee</td><td class="r">${peso(fee)}</td></tr>` : ""}
      <tr><td colspan="3">Total</td><td class="r">${peso(total)}</td></tr></tfoot></table>`;
  }

  function openOrder(id) {
    const o = state.orders.find((x) => x.id === id);
    if (!o) return;
    const u = userById(o.customerId);
    const step = STATUSES.indexOf(o.status);
    const rc = state.receipts.find((r) => r.order === o.id);
    $("#orderModalTitle").textContent = o.id;
    $("#orderModalBody").innerHTML = `
      <div class="tracker">${STATUSES.map((s, i) => `<div class="${i <= step ? "done" : ""}">${s}</div>`).join("")}</div>
      <dl class="kv">
        <dt>Status</dt><dd>${statusSelect(o, "data-modal-status")}</dd>
        <dt>Date</dt><dd>${fmtDate(o.date)}</dd>
        <dt>Customer</dt><dd>${esc(orderCustomerName(o))} · ${esc(o.customer)}${u ? "" : ' <span class="tag-hidden">Account deleted</span>'}</dd>
        <dt>Phone</dt><dd>${esc(o.phone || (u && u.phone) || "—")}</dd>
        <dt>${o.payment === "store" ? "Pickup" : "Deliver to"}</dt><dd>${esc(o.payment === "store" ? "Sta.fe Palards Store" : (o.address || (u && u.address) || "—"))}</dd>
        <dt>Payment</dt><dd>${esc(payName(o.payment))}${rc ? ` · <span class="pill ${rc.status === "Paid" ? "paid" : "unpaid"}">${esc(rc.status)}</span>` : ""}</dd>
      </dl>
      ${itemsTable(o.items, o.fee, SP.orderTotal(o))}`;
    modal("orderModal").show();
  }

  function deleteOrder(id) {
    confirmBox("Delete order?", `Order ${id} and its receipt will be removed for you and for the customer.`, "Delete", () => {
      run("order_delete", { id }).then((ok) => { if (ok) { refresh(); toast(`Order ${id} deleted`); } });
    });
  }

  /* ---------------- Receipts ---------------- */
  function renderReceipts() {
    const list = state.receipts.filter((r) => matches(r.id + " " + r.order + " " + r.method + " " + r.status + " " + receiptCustomer(r) + " " + r.customer));
    $("#receiptRows").innerHTML = list.length ? list.map((r) => `
      <tr>
        <td><b>${esc(r.id)}</b></td><td>${esc(r.order)}</td>
        <td>${esc(receiptCustomer(r))}</td>
        <td class="num">${fmtDate(r.date)}</td>
        <td class="num">${peso(r.total)}</td><td>${esc(r.method)}</td>
        <td><span class="pill ${r.status === "Paid" ? "paid" : "unpaid"}">${esc(r.status)}</span></td>
        <td><div class="row-actions">
          <button type="button" class="act" data-toggle-paid="${esc(r.id)}">${svg(r.status === "Paid" ? "refresh" : "check")} ${r.status === "Paid" ? "Mark Unpaid" : "Mark Paid"}</button>
          <button type="button" class="act" data-open-receipt="${esc(r.id)}">${svg("eye")} View</button>
          <button type="button" class="act danger" data-del-receipt="${esc(r.id)}" aria-label="Delete ${esc(r.id)}">${svg("trash")}</button>
        </div></td>
      </tr>`).join("") : `<tr><td colspan="8" class="empty-cell"><div class="empty-state">${svg("receipt")}<h3>No receipts found</h3><p>${searchTerm ? "Try another word." : "Receipts are created when customers place orders."}</p></div></td></tr>`;
  }
  function togglePaid(id) {
    run("receipt_toggle", { id }).then((ok) => {
      if (!ok) return;
      refresh();
      const r = state.receipts.find((x) => x.id === id);
      if (r) toast(`${id} marked ${r.status}`);
    });
  }
  function openReceipt(id) {
    const r = state.receipts.find((x) => x.id === id);
    if (!r) return;
    $("#receiptModalTitle").textContent = r.id;
    $("#receiptModalBody").innerHTML = `<div class="receipt-paper">
      <div class="r-head"><img src="images/logo.png" alt=""><b>Sta.fe Palards Store</b><small>Your Local Store, Now Just a Click Away!</small></div>
      <dl class="kv">
        <dt>Receipt #</dt><dd>${esc(r.id)}</dd><dt>Order #</dt><dd>${esc(r.order)}</dd>
        <dt>Date</dt><dd>${fmtDate(r.date)}</dd><dt>Customer</dt><dd>${esc(receiptCustomer(r))}</dd>
        <dt>Payment</dt><dd>${esc(r.method)}</dd><dt>Status</dt><dd><span class="pill ${r.status === "Paid" ? "paid" : "unpaid"}">${esc(r.status)}</span></dd>
      </dl>
      ${itemsTable(r.items, null, r.total)}
      <p class="text-center small mt-3 mb-0">Salamat sa pagbili! Thank you for shopping with us.</p></div>`;
    modal("receiptModal").show();
  }
  function deleteReceipt(id) {
    confirmBox("Delete receipt?", `Receipt ${id} will be removed for you and for the customer.`, "Delete", () => {
      run("receipt_delete", { id }).then((ok) => { if (ok) { refresh(); toast(`Receipt ${id} deleted`); } });
    });
  }

  /* ---------------- Customers ---------------- */
  function lastLoginOf(u) {
    const l = logs.find((x) => x.type === "customer" && x.status === "success" && x.name.toLowerCase() === u.email.toLowerCase());
    return l ? l.time : "";
  }
  function renderCustomers() {
    const list = state.users.filter((u) => matches(fullName(u) + " " + u.email + " " + (u.username || "") + " " + u.phone + " " + u.address));
    $("#customerRows").innerHTML = list.length ? list.map((u) => {
      const last = lastLoginOf(u);
      return `<tr>
        <td><div class="prod-cell"><span class="avatar-sm">${svg("user")}</span><div>${esc(fullName(u))}<small>${last ? "Last login " + esc(fmtDateTime(last)) : "Joined " + esc(fmtDate(u.joined))}</small></div></div></td>
        <td>${esc(u.email)}<br><small class="text-secondary">@${esc(u.username || "")}</small></td>
        <td class="num">${esc(u.phone)}</td>
        <td>${esc(u.address)}</td>
        <td class="num">${u.orders || 0}</td>
        <td><div class="row-actions">
          <button type="button" class="act" data-cust-orders="${esc(u.email)}">${svg("clipboard")} Orders</button>
          <button type="button" class="act" data-edit-cust="${u.id}">${svg("pencil")} Edit</button>
          <button type="button" class="act danger" data-del-cust="${u.id}" aria-label="Delete ${esc(fullName(u))}">${svg("trash")}</button>
        </div></td>
      </tr>`;
    }).join("") : `<tr><td colspan="6" class="empty-cell"><div class="empty-state">${svg("users")}<h3>No customers found</h3><p>${searchTerm ? "Try another word." : "Customers appear here after they create an account."}</p></div></td></tr>`;
  }

  let editingCust = null;
  function openCustomer(id) {
    const u = userById(id);
    if (!u) return;
    editingCust = u.id;
    $("#cuFirst").value = u.first; $("#cuLast").value = u.last; $("#cuEmail").value = u.email;
    $("#cuPhone").value = u.phone; $("#cuAddress").value = u.address; $("#cuPass").value = "";
    showError($("#customerError"), "");
    modal("customerModal").show();
  }
  $("#customerForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const err = $("#customerError");
    const f = { id: editingCust, first: $("#cuFirst").value.trim(), last: $("#cuLast").value.trim(), email: $("#cuEmail").value.trim().toLowerCase(),
      phone: $("#cuPhone").value.trim(), address: $("#cuAddress").value.trim(), password: $("#cuPass").value };
    if ([f.first, f.last, f.email, f.phone, f.address].some((x) => !x)) return showError(err, "All fields except password are required.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return showError(err, "Enter a valid email address.");
    if (f.password && f.password.length < 8) return showError(err, "The new password needs at least 8 characters.");
    const btn = $("#customerForm button[type=submit]");
    busy(btn, true);
    run("customer_save", f, err).then((ok) => {
      busy(btn, false);
      if (!ok) return;
      modal("customerModal").hide();
      refresh(); toast(`${f.first} ${f.last} updated`);
    });
  });
  function deleteCustomer(id) {
    const u = userById(id);
    if (!u) return;
    confirmBox("Delete customer?", `${fullName(u)} (${u.email}) will no longer be able to log in. Their past orders and receipts stay in your records.`, "Delete", () => {
      run("customer_delete", { id }).then((ok) => { if (ok) { refresh(); toast(`${fullName(u)} deleted`); } });
    });
  }

  /* ---------------- Login logs ---------------- */
  function fmtDateTime(s) {
    const d = new Date(String(s).replace(" ", "T"));
    if (isNaN(d)) return String(s);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) + " " +
      d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }
  function device(agent) {
    const a = agent || "";
    const browser = /Edg\//.test(a) ? "Edge" : /OPR\//.test(a) ? "Opera" : /Chrome\//.test(a) ? "Chrome" : /Firefox\//.test(a) ? "Firefox" : /Safari\//.test(a) ? "Safari" : "Browser";
    const os = /Android/.test(a) ? "Android" : /iPhone|iPad/.test(a) ? "iPhone/iPad" : /Windows/.test(a) ? "Windows" : /Mac OS X/.test(a) ? "Mac" : /Linux/.test(a) ? "Linux" : "";
    return a ? browser + (os ? " on " + os : "") : "—";
  }
  const LOG_TABS = [["All", "All"], ["admin", "Admin"], ["customer", "Customers"], ["failed", "Failed"]];
  function renderLogs() {
    const count = (k) => k === "All" ? logs.length : k === "failed" ? logs.filter((l) => l.status === "failed").length : logs.filter((l) => l.type === k).length;
    $("#logTabs").innerHTML = LOG_TABS.map(([k, label]) =>
      `<button type="button" role="tab" aria-selected="${k === logTab}" class="${k === logTab ? "active" : ""}" data-log-tab="${k}">${label}<span class="count">(${count(k)})</span></button>`).join("");
    const list = logs.filter((l) => (logTab === "All" || (logTab === "failed" ? l.status === "failed" : l.type === logTab)) &&
      matches(l.name + " " + l.fullName + " " + l.ip + " " + l.status + " " + l.type));
    const EV = { success: "Logged in", failed: "Failed login", logout: "Logged out" };
    $("#logRows").innerHTML = list.length ? list.map((l) => `<tr>
        <td class="log-time">${esc(fmtDateTime(l.time))}</td>
        <td><span class="who ${l.type === "admin" ? "admin" : "customer"}">${svg(l.type === "admin" ? "shield" : "user")} ${l.type === "admin" ? "Admin" : "Customer"}</span></td>
        <td>${esc(l.fullName || "—")}<br><small class="text-secondary">${esc(l.name)}</small></td>
        <td><span class="ev ${esc(l.status)}">${esc(EV[l.status] || l.status)}</span></td>
        <td class="num">${esc(l.ip || "—")}</td>
        <td class="log-dev" title="${esc(l.agent)}">${esc(device(l.agent))}</td>
      </tr>`).join("") : `<tr><td colspan="6" class="empty-cell"><div class="empty-state">${svg("shield")}<h3>No logs found</h3><p>${searchTerm ? "Try another word." : "Logins will appear here."}</p></div></td></tr>`;
  }
  $("#clearLogsBtn").addEventListener("click", () => {
    confirmBox("Delete old logs?", "Login logs older than 30 days will be deleted from the database.", "Delete", () => {
      run("logs_clear", { olderThanDays: 30 }).then((ok) => { if (ok) { refresh(); toast("Old login logs deleted"); } });
    });
  });

  /* ---------------- Settings ---------------- */
  let bannerImg = "";
  function renderSettings() {
    $("#stFee").value = catalog.settings.deliveryFee;
    $("#stAnn").value = catalog.settings.announcement || "";
    bannerImg = catalog.settings.banner || "images/banner.jpg";
    $("#stBannerPreview").src = bannerImg;
    $("#stBannerFile").value = "";
    showError($("#storeError"), "");
    $("#acUser").value = adminInfo.username; $("#acCurrent").value = ""; $("#acNew").value = ""; $("#acNew2").value = "";
    showError($("#adminAccError"), "");
    renderPayments();
  }
  function renderBackup() {
    $("#backupFile").value = "";
    $("#restoreBackupBtn").disabled = true;
    showError($("#backupError"), "");
  }
  function renderPayments() {
    $("#paymentRows").innerHTML = catalog.payments.map((p) => `
      <div class="pay-admin">
        <img src="${esc(p.img || "images/logo.png")}" alt="">
        <div><b>${esc(p.name)}</b><span>${esc(p.desc)}</span></div>
        <label class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" data-pay-toggle="${esc(p.id)}"${p.enabled ? " checked" : ""} aria-label="Enable ${esc(p.name)}"></label>
      </div>`).join("");
  }
  $("#stBannerFile").addEventListener("change", (e) => {
    readImage(e.target.files[0], 1600, 900, (url, err) => {
      if (err) return showError($("#storeError"), err);
      showError($("#storeError"), "");
      bannerImg = url; $("#stBannerPreview").src = url;
    });
  });
  $("#stBannerReset").addEventListener("click", () => { bannerImg = "images/banner.jpg"; $("#stBannerFile").value = ""; $("#stBannerPreview").src = bannerImg; });
  $("#storeForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const feeText = $("#stFee").value.trim();
    const fee = Number(feeText);
    if (feeText === "" || !isFinite(fee) || fee < 0) return showError($("#storeError"), "Please enter a valid delivery fee (0 or more).");
    showError($("#storeError"), "");
    const btn = $("#storeForm button[type=submit]");
    busy(btn, true);
    run("settings_save", { deliveryFee: fee, announcement: $("#stAnn").value.trim(), banner: bannerImg }, $("#storeError")).then((ok) => {
      busy(btn, false);
      if (ok) { bannerImg = catalog.settings.banner; toast("Store settings saved"); }
    });
  });

  $("#downloadBackupBtn").addEventListener("click", () => {
    const btn = $("#downloadBackupBtn");
    busy(btn, true);
    SP.api("admin", "backup_export", {})
      .then((backup) => {
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `stafe-palards-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast("Backup downloaded. Store it somewhere safe.");
      })
      .catch((err) => {
        if (err.status === 401) { adminInfo = null; route(); }
        showError($("#backupError"), err.message);
      })
      .finally(() => busy(btn, false));
  });
  $("#backupFile").addEventListener("change", (e) => {
    $("#restoreBackupBtn").disabled = !e.target.files.length;
    showError($("#backupError"), "");
  });
  $("#restoreBackupBtn").addEventListener("click", () => {
    const file = $("#backupFile").files[0];
    if (!file) return showError($("#backupError"), "Choose a backup file first.");
    const reader = new FileReader();
    reader.onerror = () => showError($("#backupError"), "Could not read the selected backup file.");
    reader.onload = () => {
      let backup;
      try { backup = JSON.parse(reader.result); }
      catch (_) { showError($("#backupError"), "The selected file is not valid JSON."); return; }
      if (!backup || backup.format !== "stafe-palards-backup" || backup.version !== 1 || !backup.tables) {
        showError($("#backupError"), "This is not a supported Sta.fe Palards backup file."); return;
      }
      showError($("#backupError"), "");
      confirmBox(
        "Replace all store records?",
        "This will permanently replace the current database records with the selected backup. Continue only if you are sure.",
        "Restore",
        () => {
          const btn = $("#restoreBackupBtn");
          busy(btn, true);
          SP.api("admin", "backup_restore", { backup })
            .then(() => {
              adminInfo = null;
              closeModals();
              go("login");
              toast("Backup restored. Log in using the restored admin account.");
            })
            .catch((err) => {
              if (err.status === 401) { adminInfo = null; route(); }
              showError($("#backupError"), err.message);
            })
            .finally(() => busy(btn, false));
        }
      );
    };
    reader.readAsText(file);
  });

  $("#adminAccForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const err = $("#adminAccError");
    const username = $("#acUser").value.trim();
    const cur = $("#acCurrent").value, nw = $("#acNew").value, nw2 = $("#acNew2").value;
    if (!username) return showError(err, "Please enter a username.");
    if (!cur) return showError(err, "Please enter your current password.");
    if (nw && nw.length < 8) return showError(err, "The new password needs at least 8 characters.");
    if (nw !== nw2) return showError(err, "The new passwords don't match.");
    const btn = $("#adminAccForm button[type=submit]");
    busy(btn, true);
    run("account_save", { username, current: cur, new: nw }, err).then((ok) => {
      busy(btn, false);
      if (!ok) return;
      showError(err, "");
      $("#acCurrent").value = ""; $("#acNew").value = ""; $("#acNew2").value = "";
      renderChrome(); toast("Admin account updated");
    });
  });

  /* ---------------- Events ---------------- */
  $(".side-nav").addEventListener("click", (e) => {
    const link = e.target.closest("a[data-nav]");
    if (!link || !VIEWS.includes(link.dataset.nav)) return;
    e.preventDefault();
    go(link.dataset.nav);
  });

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-edit-product],[data-del-product],[data-save-stock],[data-edit-cat],[data-del-cat],[data-move-cat],[data-tab],[data-log-tab],[data-open-order],[data-del-order],[data-toggle-paid],[data-open-receipt],[data-del-receipt],[data-edit-cust],[data-del-cust],[data-cust-orders],[data-toggle-pass],#addProductBtn,#addCategoryBtn");
    if (!t || t.disabled) return;
    const d = t.dataset;
    if (t.id === "addProductBtn") openProduct(null);
    else if (t.id === "addCategoryBtn") openCategory(null);
    else if (d.editProduct) openProduct(d.editProduct);
    else if (d.delProduct) deleteProduct(d.delProduct);
    else if (d.saveStock) saveInventoryStock(d.saveStock, t);
    else if (d.editCat != null) openCategory(Number(d.editCat));
    else if (d.delCat != null) deleteCategory(Number(d.delCat));
    else if (d.moveCat != null) moveCategory(Number(d.moveCat), Number(d.d));
    else if (d.tab) {
      if (t.closest("#reportOrderTabs")) { reportOrderTab = d.tab; renderReports(); }
      else { orderTab = d.tab; renderOrders(); }
      paintIcons();
    }
    else if (d.logTab) { logTab = d.logTab; renderLogs(); paintIcons(); }
    else if (d.openOrder) { e.preventDefault(); openOrder(d.openOrder); }
    else if (d.delOrder) deleteOrder(d.delOrder);
    else if (d.togglePaid) togglePaid(d.togglePaid);
    else if (d.openReceipt) openReceipt(d.openReceipt);
    else if (d.delReceipt) deleteReceipt(d.delReceipt);
    else if (d.editCust) openCustomer(Number(d.editCust));
    else if (d.delCust) deleteCustomer(Number(d.delCust));
    else if (d.custOrders) { orderTab = "All"; pendingSearch = d.custOrders; go("orders"); }
    else if (d.togglePass) {
      const inp = document.getElementById(d.togglePass);
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      t.setAttribute("aria-label", show ? "Hide password" : "Show password");
      t.innerHTML = `<i data-icon="${show ? "eyeOff" : "eye"}"></i>`; paintIcons(t);
    }
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.toggleActive || t.dataset.togglePopular) {
      const id = t.dataset.toggleActive || t.dataset.togglePopular;
      const field = t.dataset.toggleActive ? "active" : "popular";
      const on = t.checked;
      t.disabled = true;
      run("product_toggle", { id, field, value: on }).then((ok) => {
        t.disabled = false;
        if (!ok) { t.checked = !on; return; }
        const p = catalog.products.find((x) => x.id === id);
        if (field === "active") { renderProducts(); paintIcons(); }
        if (p) toast(field === "active" ? `“${p.name}” is now ${on ? "visible to" : "hidden from"} customers`
          : (on ? `“${p.name}” added to Popular This Week` : `“${p.name}” removed from Popular This Week`));
      });
    } else if (t.dataset.orderStatus) setOrderStatus(t.dataset.orderStatus, t.value);
    else if (t.dataset.modalStatus) setOrderStatus(t.dataset.modalStatus, t.value);
    else if (t.dataset.payToggle) {
      const id = t.dataset.payToggle, on = t.checked;
      if (!on && catalog.payments.filter((p) => p.enabled).length <= 1) {
        t.checked = true; toast("At least one payment method must stay on.", true); return;
      }
      t.disabled = true;
      run("payment_toggle", { id, enabled: on }).then((ok) => {
        t.disabled = false;
        if (!ok) { t.checked = !on; return; }
        const p = catalog.payments.find((x) => x.id === id);
        if (p) toast(`${p.name} ${on ? "turned on" : "turned off"}`);
      });
    }
  });

  $("#adCatFilter").addEventListener("change", (e) => { productCat = e.target.value; renderProducts(); paintIcons(); });
  $("#reportRange").addEventListener("change", (e) => { reportPeriod = e.target.value; renderReports(); });
  $("#reportFrom").addEventListener("change", (e) => { reportFrom = e.target.value; renderReports(); });
  $("#reportTo").addEventListener("change", (e) => { reportTo = e.target.value; renderReports(); });
  $("#searchForm").addEventListener("submit", (e) => { e.preventDefault(); searchTerm = $("#searchInput").value; refresh(); });
  $("#searchInput").addEventListener("input", (e) => { searchTerm = e.target.value; refresh(); });

  $("#adminLoginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const err = $("#adLoginError");
    const u = $("#adUser").value.trim(), p = $("#adPass").value;
    if (!u || !p) return showError(err, "Enter the admin username and password.");
    const btn = $("#adminLoginForm button[type=submit]");
    busy(btn, true);
    SP.api("admin", "login", { username: u, password: p })
      .then((boot) => {
        showError(err, "");
        apply(boot);
        $("#adminLoginForm").reset();
        go("dashboard");
        toast(`Welcome, ${adminInfo.username}!`);
      })
      .catch((ex) => showError(err, ex.message))
      .finally(() => busy(btn, false));
  });
  $("#logoutBtn").addEventListener("click", () => {
    SP.api("admin", "logout", {}).catch(() => null).then(() => { adminInfo = null; closeModals(); go("login"); });
  });

  /* ---------------- Live updates ----------------
     Every few seconds the panel asks the server for the latest data,
     so new orders, new customers and new logins appear by themselves. */
  let polling = false;
  function poll() {
    if (polling || !adminInfo || document.hidden) return;
    polling = true;
    SP.api("admin", "bootstrap", {})
      .then((boot) => {
        if (!boot.admin) { adminInfo = null; closeModals(); route(); return; }
        if (JSON.stringify(boot) === lastSig) return;
        apply(boot);
        if (!modalOpen()) refresh(); else renderChrome();
      })
      .catch((err) => { if (err.status === 401) { adminInfo = null; closeModals(); route(); } })
      .finally(() => { polling = false; });
  }

  /* ---------------- Start ---------------- */
  SP.api("admin", "bootstrap", {})
    .then((boot) => apply(boot))
    .catch((err) => { if (err.status !== 401) throw err; })
    .then(() => {
      window.addEventListener("hashchange", () => { route(); poll(); }); // fresh data each time a page opens
      route();
      setInterval(poll, 5000);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(); });
    })
    .catch((err) => SP.fatal(err.message));
})();

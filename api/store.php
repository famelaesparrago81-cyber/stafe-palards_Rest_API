<?php
/* Sta.fe Palards Store — API for the customer app (index.php).
   Called as  api/store.php?action=NAME  with a JSON body. */
declare(strict_types=1);
require __DIR__ . '/db.php';

/* ---------------- Logged-in customer ---------------- */
function me(): ?array
{
    $id = $_SESSION['customer_id'] ?? null;
    if (!$id) return null;
    $c = one('SELECT * FROM customers WHERE id = ?', [(int)$id]);
    if (!$c) unset($_SESSION['customer_id']); // account was deleted by the admin
    return $c;
}
function need_me(): array
{
    $c = me();
    if (!$c) fail('Please log in again.', 401);
    return $c;
}
function full_name(array $c): string { return trim($c['first_name'] . ' ' . $c['last_name']); }

function cart_of(int $cid): array
{
    return array_map(fn($r) => ['id' => $r['product_id'], 'qty' => (int)$r['qty']],
        all('SELECT ci.product_id, ci.qty FROM cart_items ci JOIN products p ON p.id = ci.product_id
             WHERE ci.customer_id = ? AND p.active = 1 ORDER BY ci.product_id', [$cid]));
}
// Replaces the whole cart with the given lines (only real, available products)
function cart_replace(int $cid, $lines): void
{
    $lines = is_array($lines) ? $lines : [];
    $clean = [];
    foreach ($lines as $l) {
        if (!is_array($l)) continue;
        $pid = (string)($l['id'] ?? '');
        $qty = max(1, min(999, (int)($l['qty'] ?? 1)));
        if ($pid === '') continue;
        $lock = db()->inTransaction() && db()->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
        $p = one('SELECT id, name, stock FROM products WHERE id = ? AND active = 1' . $lock, [$pid]);
        if (!$p) continue;
        $available = max(0, (int)$p['stock'] - reserved_stock($pid));
        if ($qty > $available) {
            if (db()->inTransaction()) db()->rollBack();
            fail('Only ' . $available . ' ' . ($available === 1 ? 'unit' : 'units') . ' of ' . $p['name'] . ' available. Update your cart and try again.');
        }
        $clean[$pid] = $qty;
    }
    q('DELETE FROM cart_items WHERE customer_id = ?', [$cid]);
    foreach ($clean as $pid => $qty) q('INSERT INTO cart_items (customer_id, product_id, qty) VALUES (?, ?, ?)', [$cid, $pid, $qty]);
}

function bootstrap(): array
{
    $cat = catalog(false); // customers only get available products
    $c = me();
    if (!$c) return ['catalog' => $cat, 'user' => null];
    $cid = (int)$c['id'];
    return [
        'catalog' => $cat,
        'user' => customer_public($c),
        'cart' => cart_of($cid),
        'payment' => $c['pref_payment'],
        'notifs' => ['order' => (bool)$c['notif_order'], 'promo' => (bool)$c['notif_promo'], 'sms' => (bool)$c['notif_sms']],
        'orders' => orders_list('customer_id = ?', [$cid]),
        'receipts' => receipts_list('customer_id = ?', [$cid]),
    ];
}

switch ($ACTION) {

    case 'bootstrap':
        ok(bootstrap());

    case 'login': {
        $id = strtolower(in_str('id', 120));
        $pw = (string)(in_raw('password') ?? '');
        if ($id === '' || $pw === '') fail('Enter your email or username and your password.');
        $c = one('SELECT * FROM customers WHERE LOWER(email) = ? OR LOWER(username) = ?', [$id, $id]);
        if (!$c || !password_verify($pw, $c['password_hash'])) {
            log_login('customer', $c ? (int)$c['id'] : null, $id, $c ? full_name($c) : null, 'failed');
            fail("That email/username and password don't match. Check them and try again.");
        }
        session_regenerate_id(true);
        $_SESSION['customer_id'] = (int)$c['id'];
        log_login('customer', (int)$c['id'], $c['email'], full_name($c), 'success');
        ok(bootstrap());
    }

    case 'register': {
        $f = ['first' => in_str('first', 60), 'last' => in_str('last', 60), 'email' => strtolower(in_str('email', 120)),
              'phone' => in_str('phone', 30), 'address' => in_str('address', 255)];
        $pw = (string)(in_raw('password') ?? '');
        foreach ($f as $v) if ($v === '') fail('Please fill in all fields marked with *.');
        if (!valid_email($f['email'])) fail('Enter a valid email address, like juan@email.com.');
        if (!valid_phone($f['phone'])) fail('Enter a valid phone number with country code.');
        if (strlen($pw) < 8) fail('Your password needs at least 8 characters.');
        if (one('SELECT id FROM customers WHERE LOWER(email) = ?', [$f['email']])) fail('An account with this email already exists. Sign in instead.');
        $base = preg_replace('/[^a-z0-9._-]/', '', explode('@', $f['email'])[0]) ?: 'user';
        $uname = $base; $n = 2;
        while (one('SELECT id FROM customers WHERE LOWER(username) = ?', [$uname])) $uname = $base . $n++;
        q('INSERT INTO customers (first_name, last_name, username, email, phone, address, password_hash, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [$f['first'], $f['last'], $uname, $f['email'], $f['phone'], $f['address'], password_hash($pw, PASSWORD_DEFAULT), now()]);
        $cid = (int)db()->lastInsertId();
        session_regenerate_id(true);
        $_SESSION['customer_id'] = $cid;
        log_login('customer', $cid, $f['email'], $f['first'] . ' ' . $f['last'], 'success');
        ok(bootstrap());
    }

    case 'logout': {
        $c = me();
        if ($c) log_login('customer', (int)$c['id'], $c['email'], full_name($c), 'logout');
        unset($_SESSION['customer_id']);
        ok(bootstrap());
    }

    case 'cart_save': {
        $c = need_me();
        cart_replace((int)$c['id'], in_raw('cart'));
        ok(['cart' => cart_of((int)$c['id'])]);
    }

    case 'prefs_save': {
        $c = need_me();
        $pay = in_str('payment', 20);
        if ($pay !== '' && one('SELECT id FROM payment_methods WHERE id = ? AND enabled = 1', [$pay])) {
            q('UPDATE customers SET pref_payment = ? WHERE id = ?', [$pay, (int)$c['id']]);
        }
        $n = in_raw('notifs');
        if (is_array($n)) {
            q('UPDATE customers SET notif_order = ?, notif_promo = ?, notif_sms = ? WHERE id = ?',
              [empty($n['order']) ? 0 : 1, empty($n['promo']) ? 0 : 1, empty($n['sms']) ? 0 : 1, (int)$c['id']]);
        }
        ok(bootstrap());
    }

    case 'profile_save': {
        $c = need_me();
        $f = ['first' => in_str('first', 60), 'last' => in_str('last', 60), 'email' => strtolower(in_str('email', 120)),
              'phone' => in_str('phone', 30), 'address' => in_str('address', 255)];
        foreach ($f as $v) if ($v === '') fail('All fields are required.');
        if (!valid_email($f['email'])) fail('Enter a valid email address.');
        if (!valid_phone($f['phone'])) fail('Enter a valid phone number with country code.');
        if (one('SELECT id FROM customers WHERE LOWER(email) = ? AND id <> ?', [$f['email'], (int)$c['id']])) fail('Another account already uses this email.');
        q('UPDATE customers SET first_name = ?, last_name = ?, email = ?, phone = ?, address = ? WHERE id = ?',
          [$f['first'], $f['last'], $f['email'], $f['phone'], $f['address'], (int)$c['id']]);
        q('UPDATE orders SET customer_email = ? WHERE customer_id = ?', [$f['email'], (int)$c['id']]);
        q('UPDATE receipts SET customer_email = ? WHERE customer_id = ?', [$f['email'], (int)$c['id']]);
        ok(bootstrap());
    }

    case 'address_save': {
        $c = need_me();
        $a = in_str('address', 255);
        if ($a === '') fail('Please enter your address.');
        q('UPDATE customers SET address = ? WHERE id = ?', [$a, (int)$c['id']]);
        ok(bootstrap());
    }

    case 'password_change': {
        $c = need_me();
        $cur = (string)(in_raw('current') ?? '');
        $new = (string)(in_raw('new') ?? '');
        if (!password_verify($cur, $c['password_hash'])) fail('Your current password is incorrect.');
        if (strlen($new) < 8) fail('The new password needs at least 8 characters.');
        q('UPDATE customers SET password_hash = ? WHERE id = ?', [password_hash($new, PASSWORD_DEFAULT), (int)$c['id']]);
        ok(null);
    }

    case 'place_order': {
        $c = need_me();
        $cid = (int)$c['id'];
        $pay = one('SELECT * FROM payment_methods WHERE id = ? AND enabled = 1', [in_str('payment', 20)]);
        if (!$pay) fail('Please choose an available payment method.');
        db()->beginTransaction();
        cart_replace($cid, in_raw('cart'));
        // prices always come from the database, never from the browser
        $lines = all('SELECT p.id, p.name, p.price, ci.qty FROM cart_items ci JOIN products p ON p.id = ci.product_id
                      WHERE ci.customer_id = ? AND p.active = 1 ORDER BY p.sort_order, p.id', [$cid]);
        if (!$lines) { db()->rollBack(); fail('Your cart is empty.'); }
        $fee = $pay['id'] === 'store' ? 0.0 : (float)get_setting('delivery_fee', '10');
        $subtotal = 0.0;
        foreach ($lines as $l) $subtotal += (float)$l['price'] * (int)$l['qty'];
        $date = today();
        $orderId = unique_id('ORD-' . date('Ymd') . '-', 'orders', 3);
        $address = $pay['id'] === 'store' ? 'Pick up at Sta.fe Palards Store' : $c['address'];
        q('INSERT INTO orders (id, customer_id, customer_email, customer_name, phone, address, order_date, status, payment_id, delivery_fee, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [$orderId, $cid, $c['email'], full_name($c), $c['phone'], $address, $date, 'Pending', $pay['id'], $fee, now()]);
        $receiptId = unique_id('RCP-', 'receipts', 3);
        $paidNow = in_array($pay['id'], ['gcash', 'bank'], true);
        q('INSERT INTO receipts (id, order_no, customer_id, customer_email, receipt_date, total, method, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [$receiptId, $orderId, $cid, $c['email'], $date, round($subtotal + $fee, 2), $pay['name'], $paidNow ? 'Paid' : 'Unpaid', now()]);
        foreach ($lines as $l) {
            $row = [$l['id'], $l['name'], (float)$l['price'], (int)$l['qty']];
            q('INSERT INTO order_items (order_id, product_id, product_name, price, qty) VALUES (?, ?, ?, ?, ?)', array_merge([$orderId], $row));
            q('INSERT INTO receipt_items (receipt_id, product_id, product_name, price, qty) VALUES (?, ?, ?, ?, ?)', array_merge([$receiptId], $row));
        }
        q('DELETE FROM cart_items WHERE customer_id = ?', [$cid]);
        q('UPDATE customers SET pref_payment = ? WHERE id = ?', [$pay['id'], $cid]);
        db()->commit();
        ok(['orderId' => $orderId, 'boot' => bootstrap()]);
    }

    default:
        fail('Unknown action.', 404);
}

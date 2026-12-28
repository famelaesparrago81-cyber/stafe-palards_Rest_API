<?php
/* Sta.fe Palards Store — API for the admin panel (admin.php).
   Called as  api/admin.php?action=NAME  with a JSON body.
   Every action except "login" needs a logged-in admin. */
declare(strict_types=1);
require __DIR__ . '/db.php';

const STATUSES = ['Pending', 'Processing', 'Out for Delivery', 'Delivered'];
const BACKUP_TABLES = [
    'admins', 'customers', 'login_logs', 'categories', 'products', 'payment_methods',
    'settings', 'cart_items', 'orders', 'order_items', 'receipts', 'receipt_items',
];

function backup_columns(string $table): array
{
    $driver = db()->getAttribute(PDO::ATTR_DRIVER_NAME);
    if ($driver === 'mysql') {
        return array_column(all("SHOW COLUMNS FROM `$table`"), 'Field');
    }
    if ($driver === 'sqlite') {
        return array_column(all("PRAGMA table_info(`$table`)"), 'name');
    }
    fail('Database backup is not supported by this database driver.', 500);
}

function admin_me(): ?array
{
    $id = $_SESSION['admin_id'] ?? null;
    if (!$id) return null;
    $a = one('SELECT * FROM admins WHERE id = ?', [(int)$id]);
    if (!$a) unset($_SESSION['admin_id']);
    return $a;
}

function admin_bootstrap(array $a): array
{
    $customers = all('SELECT * FROM customers ORDER BY created_at DESC, id DESC');
    $counts = [];
    foreach (all('SELECT customer_id, COUNT(*) AS n FROM orders WHERE customer_id IS NOT NULL GROUP BY customer_id') as $r) $counts[(int)$r['customer_id']] = (int)$r['n'];
    $users = array_map(function ($c) use ($counts) {
        $u = customer_public($c);
        $u['orders'] = $counts[(int)$c['id']] ?? 0;
        return $u;
    }, $customers);
    $logs = array_map(fn($l) => [
        'id' => (int)$l['id'], 'type' => $l['user_type'], 'name' => $l['login_name'], 'fullName' => $l['full_name'] ?? '',
        'status' => $l['status'], 'ip' => $l['ip_address'] ?? '', 'agent' => $l['user_agent'] ?? '', 'time' => $l['created_at'],
    ], all('SELECT * FROM login_logs ORDER BY created_at DESC, id DESC LIMIT 500'));
    return [
        'admin' => ['username' => $a['username'], 'name' => $a['full_name']],
        'catalog' => catalog(true),
        'users' => $users,
        'orders' => orders_list(),
        'receipts' => receipts_list(),
        'logs' => $logs,
    ];
}

function category_id(string $name): ?int
{
    $r = one('SELECT id FROM categories WHERE name = ?', [$name]);
    return $r ? (int)$r['id'] : null;
}

/* ---------------- Login (no session needed) ---------------- */
if ($ACTION === 'login') {
    $u = in_str('username', 50);
    $pw = (string)(in_raw('password') ?? '');
    if ($u === '' || $pw === '') fail('Enter the admin username and password.');
    $a = one('SELECT * FROM admins WHERE LOWER(username) = ?', [strtolower($u)]);
    if (!$a || !password_verify($pw, $a['password_hash'])) {
        log_login('admin', $a ? (int)$a['id'] : null, $u, $a['full_name'] ?? null, 'failed');
        fail('Wrong admin username or password.');
    }
    session_regenerate_id(true);
    $_SESSION['admin_id'] = (int)$a['id'];
    log_login('admin', (int)$a['id'], $a['username'], $a['full_name'], 'success');
    ok(admin_bootstrap($a));
}

$A = admin_me();
if ($ACTION === 'logout') {
    if ($A) log_login('admin', (int)$A['id'], $A['username'], $A['full_name'], 'logout');
    unset($_SESSION['admin_id']);
    ok(null);
}
if (!$A && $ACTION === 'bootstrap') ok(['admin' => null]); // page just opened, not logged in yet
if (!$A) fail('Please log in as admin.', 401);

switch ($ACTION) {

    case 'bootstrap':
        break;

    case 'backup_export': {
        db()->beginTransaction();
        $tables = [];
        foreach (BACKUP_TABLES as $table) $tables[$table] = all("SELECT * FROM `$table`");
        db()->commit();
        ok([
            'format' => 'stafe-palards-backup',
            'version' => 1,
            'createdAt' => now(),
            'tables' => $tables,
        ]);
    }
    case 'backup_restore': {
        $backup = in_raw('backup');
        if (!is_array($backup) || ($backup['format'] ?? null) !== 'stafe-palards-backup' || ($backup['version'] ?? null) !== 1) {
            fail('This is not a supported Sta.fe Palards backup file.');
        }
        $tables = $backup['tables'] ?? null;
        if (!is_array($tables)) fail('The backup file is missing its database records.');
        $tableNames = array_keys($tables);
        $expectedNames = BACKUP_TABLES;
        sort($tableNames);
        sort($expectedNames);
        if ($tableNames !== $expectedNames) fail('The backup file does not contain the complete set of store records.');
        if (!is_array($tables['admins']) || count($tables['admins']) === 0) {
            fail('The backup must contain at least one admin account so you can log in after restoring it.');
        }

        $columnsByTable = [];
        foreach (BACKUP_TABLES as $table) {
            $rows = $tables[$table];
            if (!is_array($rows) || ($rows !== [] && array_keys($rows) !== range(0, count($rows) - 1))) {
                fail('The backup contains invalid records for ' . $table . '.');
            }
            $columns = backup_columns($table);
            $expectedColumns = $columns;
            sort($expectedColumns);
            foreach ($rows as $row) {
                if (!is_array($row)) fail('The backup contains an invalid record for ' . $table . '.');
                $rowColumns = array_keys($row);
                sort($rowColumns);
                if ($rowColumns !== $expectedColumns) fail('The backup structure does not match the current ' . $table . ' table.');
                foreach ($row as $value) {
                    if (!is_null($value) && !is_scalar($value)) fail('The backup contains invalid field values.');
                }
            }
            $columnsByTable[$table] = $columns;
        }

        $deleteOrder = [
            'cart_items', 'order_items', 'receipt_items', 'receipts', 'orders', 'products',
            'categories', 'payment_methods', 'settings', 'customers', 'admins', 'login_logs',
        ];
        db()->beginTransaction();
        foreach ($deleteOrder as $table) q("DELETE FROM `$table`");
        foreach (BACKUP_TABLES as $table) {
            $columns = $columnsByTable[$table];
            if (!$columns) continue;
            $quoted = array_map(fn($column) => "`$column`", $columns);
            $sql = "INSERT INTO `$table` (" . implode(', ', $quoted) . ') VALUES (' .
                implode(', ', array_fill(0, count($columns), '?')) . ')';
            foreach ($tables[$table] as $row) {
                q($sql, array_map(fn($column) => $row[$column], $columns));
            }
        }
        db()->commit();
        ok(['restored' => true]);
    }

    /* ---------- Products ---------- */
    case 'product_save': {
        $id = in_str('id', 80);
        $name = in_str('name', 60);
        $desc = in_str('desc', 120);
        $priceRaw = in_raw('price');
        $stockRaw = in_raw('stock');
        $catName = in_str('cat', 30);
        if ($name === '') fail('Please enter the product name.');
        if (!is_numeric($priceRaw) || (float)$priceRaw < 0) fail('Please enter a valid price (0 or more).');
        $stock = filter_var($stockRaw, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => 2147483647]]);
        if ($stock === false) fail('Please enter a whole inventory quantity from 0 to 2,147,483,647.');
        $price = round((float)$priceRaw, 2);
        $catId = category_id($catName);
        if ($catId === null) fail('Please choose a category.');
        if (one('SELECT id FROM products WHERE LOWER(name) = ? AND id <> ?', [mb_strtolower($name), $id])) fail('A product with this name already exists.');
        $old = $id !== '' ? one('SELECT * FROM products WHERE id = ?', [$id]) : null;
        if ($id !== '' && !$old) fail('This product was already deleted.');
        if ($old) {
            $reserved = reserved_stock($id);
            if ($stock < $reserved) fail("At least $reserved unit" . ($reserved === 1 ? '' : 's') . ' are reserved by un-delivered orders.');
        }
        $img = save_image(in_raw('img'), 'product');
        $flags = [in_bool('cover') ? 1 : 0, in_bool('popular') ? 1 : 0, in_bool('active') ? 1 : 0];
        if ($old) {
            q('UPDATE products SET name = ?, description = ?, price = ?, stock = ?, category_id = ?, image = ?, cover = ?, popular = ?, active = ? WHERE id = ?',
              array_merge([$name, $desc, $price, $stock, $catId, $img], $flags, [$id]));
            if ($old['image'] !== $img) delete_upload($old['image']);
        } else {
            $base = slugify($name); $newId = $base; $n = 2;
            while (one('SELECT id FROM products WHERE id = ?', [$newId])) $newId = $base . '-' . $n++;
            $sort = (int)(one('SELECT MAX(sort_order) AS m FROM products')['m'] ?? 0) + 1;
            q('INSERT INTO products (id, name, description, price, stock, category_id, image, cover, popular, active, sort_order, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              array_merge([$newId, $name, $desc, $price, $stock, $catId, $img], $flags, [$sort, now()]));
        }
        break;
    }
    case 'inventory_update': {
        $id = in_str('id', 80);
        $stock = filter_var(in_raw('stock'), FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => 2147483647]]);
        if ($id === '') fail('Choose a product to update.');
        if ($stock === false) fail('Please enter a whole stock quantity from 0 to 2,147,483,647.');
        $product = one('SELECT id FROM products WHERE id = ?', [$id]);
        if (!$product) fail('This product was already deleted.');
        $reserved = reserved_stock($id);
        if ($stock < $reserved) fail("At least $reserved unit" . ($reserved === 1 ? '' : 's') . ' are reserved by un-delivered orders.');
        q('UPDATE products SET stock = ? WHERE id = ?', [$stock, $id]);
        break;
    }
    case 'product_toggle': {
        $field = in_str('field', 10);
        if (!in_array($field, ['active', 'popular'], true)) fail('Unknown setting.');
        q("UPDATE products SET $field = ? WHERE id = ?", [in_bool('value') ? 1 : 0, in_str('id', 80)]);
        break;
    }
    case 'product_delete': {
        $p = one('SELECT * FROM products WHERE id = ?', [in_str('id', 80)]);
        if ($p) {
            q('DELETE FROM products WHERE id = ?', [$p['id']]); // cart lines go too (ON DELETE CASCADE)
            delete_upload($p['image']);
        }
        break;
    }

    /* ---------- Categories ---------- */
    case 'category_save': {
        $original = in_str('original', 30);
        $name = in_str('name', 30);
        if ($name === '') fail('Please enter the category name.');
        if (in_array(strtolower($name), ['all', '__none'], true)) fail('Please use a different name.');
        $dupe = one('SELECT id, name FROM categories WHERE LOWER(name) = ?', [mb_strtolower($name)]);
        if ($dupe && $dupe['name'] !== $original) fail('A category with this name already exists.');
        $img = save_image(in_raw('img'), 'category');
        if ($original !== '') {
            $old = one('SELECT * FROM categories WHERE name = ?', [$original]);
            if (!$old) fail('This category was already deleted.');
            q('UPDATE categories SET name = ?, image = ? WHERE id = ?', [$name, $img, (int)$old['id']]);
            if ($old['image'] !== $img) delete_upload($old['image']);
        } else {
            $sort = (int)(one('SELECT MAX(sort_order) AS m FROM categories')['m'] ?? 0) + 1;
            q('INSERT INTO categories (name, image, sort_order) VALUES (?, ?, ?)', [$name, $img, $sort]);
        }
        break;
    }
    case 'category_delete': {
        $c = one('SELECT * FROM categories WHERE name = ?', [in_str('name', 30)]);
        if ($c) {
            $n = (int)one('SELECT COUNT(*) AS n FROM products WHERE category_id = ?', [(int)$c['id']])['n'];
            if ($n > 0) fail("“{$c['name']}” still has $n product" . ($n === 1 ? '' : 's') . '. Move or delete ' . ($n === 1 ? 'it' : 'them') . ' first.');
            q('DELETE FROM categories WHERE id = ?', [(int)$c['id']]);
            delete_upload($c['image']);
        }
        break;
    }
    case 'category_move': {
        $cats = all('SELECT id, name FROM categories ORDER BY sort_order, id');
        $i = array_search(in_str('name', 30), array_column($cats, 'name'), true);
        $j = $i === false ? false : $i + ((int)in_raw('d') < 0 ? -1 : 1);
        if ($i !== false && $j >= 0 && $j < count($cats)) {
            [$cats[$i], $cats[$j]] = [$cats[$j], $cats[$i]];
            foreach ($cats as $k => $c) q('UPDATE categories SET sort_order = ? WHERE id = ?', [$k + 1, (int)$c['id']]);
        }
        break;
    }

    /* ---------- Orders & receipts ---------- */
    case 'order_status': {
        $id = in_str('id', 30);
        $status = in_str('status', 20);
        if (!in_array($status, STATUSES, true)) fail('Unknown status.');
        db()->beginTransaction();
        $lock = db()->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
        $order = one('SELECT status FROM orders WHERE id = ?' . $lock, [$id]);
        if (!$order) { db()->rollBack(); fail('This order no longer exists.'); }
        $items = all('SELECT product_id, product_name, qty FROM order_items WHERE order_id = ?', [$id]);
        if ($order['status'] !== 'Delivered' && $status === 'Delivered') {
            foreach ($items as $item) {
                $product = one('SELECT id FROM products WHERE id = ?', [$item['product_id']]);
                if (!$product) continue;
                $qty = (int)$item['qty'];
                if (q('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?', [$qty, $item['product_id'], $qty])->rowCount() !== 1) {
                    db()->rollBack();
                    fail('Not enough stock to deliver ' . $item['product_name'] . '. Restock it first.');
                }
            }
        } elseif ($order['status'] === 'Delivered' && $status !== 'Delivered') {
            foreach ($items as $item) {
                q('UPDATE products SET stock = stock + ? WHERE id = ?', [(int)$item['qty'], $item['product_id']]);
            }
        }
        q('UPDATE orders SET status = ? WHERE id = ?', [$status, $id]);
        // Cash on delivery / pay at store: the money is received on delivery
        if ($status === 'Delivered') q("UPDATE receipts SET status = 'Paid' WHERE order_no = ?", [$id]);
        db()->commit();
        break;
    }
    case 'order_delete': {
        $id = in_str('id', 30);
        q('DELETE FROM receipts WHERE order_no = ?', [$id]);
        q('DELETE FROM orders WHERE id = ?', [$id]);
        break;
    }
    case 'receipt_toggle':
        q("UPDATE receipts SET status = CASE WHEN status = 'Paid' THEN 'Unpaid' ELSE 'Paid' END WHERE id = ?", [in_str('id', 30)]);
        break;
    case 'receipt_delete':
        q('DELETE FROM receipts WHERE id = ?', [in_str('id', 30)]);
        break;

    /* ---------- Customers ---------- */
    case 'customer_save': {
        $cid = (int)in_raw('id');
        $c = one('SELECT * FROM customers WHERE id = ?', [$cid]);
        if (!$c) fail('This customer was already deleted.');
        $f = ['first' => in_str('first', 60), 'last' => in_str('last', 60), 'email' => strtolower(in_str('email', 120)),
              'phone' => in_str('phone', 30), 'address' => in_str('address', 255)];
        foreach ($f as $v) if ($v === '') fail('All fields except password are required.');
        if (!valid_email($f['email'])) fail('Enter a valid email address.');
        if (!valid_phone($f['phone'])) fail('Enter a valid phone number with country code.');
        if (one('SELECT id FROM customers WHERE LOWER(email) = ? AND id <> ?', [$f['email'], $cid])) fail('Another customer already uses this email.');
        $pw = (string)(in_raw('password') ?? '');
        if ($pw !== '' && strlen($pw) < 8) fail('The new password needs at least 8 characters.');
        q('UPDATE customers SET first_name = ?, last_name = ?, email = ?, phone = ?, address = ? WHERE id = ?',
          [$f['first'], $f['last'], $f['email'], $f['phone'], $f['address'], $cid]);
        if ($pw !== '') q('UPDATE customers SET password_hash = ? WHERE id = ?', [password_hash($pw, PASSWORD_DEFAULT), $cid]);
        q('UPDATE orders SET customer_email = ? WHERE customer_id = ?', [$f['email'], $cid]);
        q('UPDATE receipts SET customer_email = ? WHERE customer_id = ?', [$f['email'], $cid]);
        break;
    }
    case 'customer_delete':
        // orders and receipts are kept (customer_id becomes NULL, name/email stay)
        q('DELETE FROM customers WHERE id = ?', [(int)in_raw('id')]);
        break;

    /* ---------- Settings ---------- */
    case 'settings_save': {
        $fee = in_raw('deliveryFee');
        if (!is_numeric($fee) || (float)$fee < 0) fail('Please enter a valid delivery fee (0 or more).');
        $oldBanner = get_setting('banner');
        $banner = save_image(in_raw('banner'), 'banner') ?: 'images/banner.jpg';
        set_setting('delivery_fee', (string)round((float)$fee, 2));
        set_setting('announcement', in_str('announcement', 160));
        set_setting('banner', $banner);
        if ($oldBanner !== $banner) delete_upload($oldBanner);
        break;
    }
    case 'payment_toggle': {
        $on = in_bool('enabled');
        if (!$on && (int)one('SELECT COUNT(*) AS n FROM payment_methods WHERE enabled = 1 AND id <> ?', [in_str('id', 20)])['n'] < 1) {
            fail('At least one payment method must stay on.');
        }
        q('UPDATE payment_methods SET enabled = ? WHERE id = ?', [$on ? 1 : 0, in_str('id', 20)]);
        break;
    }
    case 'account_save': {
        $username = in_str('username', 50);
        $cur = (string)(in_raw('current') ?? '');
        $new = (string)(in_raw('new') ?? '');
        if ($username === '') fail('Please enter a username.');
        if (!password_verify($cur, $A['password_hash'])) fail('Your current password is incorrect.');
        if ($new !== '' && strlen($new) < 8) fail('The new password needs at least 8 characters.');
        if (one('SELECT id FROM admins WHERE LOWER(username) = ? AND id <> ?', [strtolower($username), (int)$A['id']])) fail('That username is already used by another admin.');
        q('UPDATE admins SET username = ? WHERE id = ?', [$username, (int)$A['id']]);
        if ($new !== '') q('UPDATE admins SET password_hash = ? WHERE id = ?', [password_hash($new, PASSWORD_DEFAULT), (int)$A['id']]);
        $A = admin_me();
        break;
    }
    case 'logs_clear': {
        $days = max(0, (int)in_raw('olderThanDays'));
        q('DELETE FROM login_logs WHERE created_at < ?', [date('Y-m-d H:i:s', time() - $days * 86400)]);
        break;
    }

    default:
        fail('Unknown action.', 404);
}

ok(admin_bootstrap($A));

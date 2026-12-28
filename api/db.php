<?php
/* Sta.fe Palards Store — shared PHP code for the API:
   database connection, JSON replies, sessions, login logs, image uploads,
   and functions that turn database rows into the shape the web pages use. */
declare(strict_types=1);
require __DIR__ . '/config.php';

date_default_timezone_set(APP_TIMEZONE);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

/* ---------------- JSON replies ---------------- */
function ok($data = null): void
{
    echo json_encode(['ok' => true, 'data' => $data], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
// Normal "please fix this" messages use HTTP 200 + ok:false so the browser console stays clean;
// real problems (not logged in, server/database errors) use 401 / 500.
function fail(string $message, int $code = 200): void
{
    http_response_code($code);
    echo json_encode(['ok' => false, 'error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}
set_exception_handler(function (Throwable $e) {
    error_log('[stafe-palards] ' . $e);
    if (db_in_transaction()) db()->rollBack();
    fail($e instanceof PDOException
        ? 'Database error. Make sure MySQL is running and database.sql was imported.'
        : 'Something went wrong on the server. Please try again.', 500);
});

/* ---------------- Request ---------------- */
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'POST' && stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') === false) {
    fail('Invalid request.', 415); // only our own pages (fetch + JSON) may change data
}
$raw = file_get_contents('php://input');
$IN = $raw ? json_decode($raw, true) : [];
if (!is_array($IN)) $IN = [];
$ACTION = (string)($_GET['action'] ?? '');

function in_str(string $key, int $max = 255): string
{
    global $IN;
    $v = $IN[$key] ?? '';
    if (!is_scalar($v)) return '';
    $v = trim(preg_replace('/\s+/u', ' ', (string)$v));
    return mb_substr($v, 0, $max);
}
function in_raw(string $key)
{
    global $IN;
    return $IN[$key] ?? null;
}
function in_bool(string $key): bool
{
    global $IN;
    return !empty($IN[$key]);
}

/* ---------------- Session ---------------- */
session_name('STAFESESSID');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
session_start();

/* ---------------- Database ---------------- */
function db(): PDO
{
    $pdo = $GLOBALS['SP_PDO'] ?? null;
    if ($pdo) return $pdo;
    // SP_TEST_DSN is only for automatic testing; normally the MySQL settings from config.php are used
    $dsn = getenv('SP_TEST_DSN') ?: ('mysql:host=' . DB_HOST . ';port=' . DB_PORT . ';dbname=' . DB_NAME . ';charset=utf8mb4');
    try {
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    } catch (PDOException $e) {
        error_log('[stafe-palards] DB connect: ' . $e->getMessage());
        fail("Cannot connect to MySQL database '" . DB_NAME . "'. Start MySQL in XAMPP and check DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASS in api/config.php. Import database.sql only for a fresh setup (see README).", 500);
    }
    if (str_starts_with($dsn, 'sqlite')) $pdo->exec('PRAGMA foreign_keys = ON');
    $GLOBALS['SP_PDO'] = $pdo;
    return $pdo;
}
function db_in_transaction(): bool
{
    $pdo = $GLOBALS['SP_PDO'] ?? null;
    return $pdo ? $pdo->inTransaction() : false;
}
function q(string $sql, array $params = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st;
}
function one(string $sql, array $params = []): ?array
{
    $r = q($sql, $params)->fetch();
    return $r === false ? null : $r;
}
function all(string $sql, array $params = []): array
{
    return q($sql, $params)->fetchAll();
}
function now(): string { return date('Y-m-d H:i:s'); }
function today(): string { return date('Y-m-d'); }

/* ---------------- Login logs ---------------- */
function client_ip(): string
{
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45);
}
function log_login(string $type, ?int $accountId, string $loginName, ?string $fullName, string $status): void
{
    q('INSERT INTO login_logs (user_type, account_id, login_name, full_name, status, ip_address, user_agent, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [
        $type, $accountId, mb_substr($loginName, 0, 120), $fullName === null ? null : mb_substr($fullName, 0, 130),
        $status, client_ip(), mb_substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255), now()
    ]);
}

/* ---------------- Settings ---------------- */
function get_setting(string $name, string $default = ''): string
{
    $r = one('SELECT value FROM settings WHERE name = ?', [$name]);
    return $r ? (string)$r['value'] : $default;
}
function set_setting(string $name, string $value): void
{
    q('DELETE FROM settings WHERE name = ?', [$name]);
    q('INSERT INTO settings (name, value) VALUES (?, ?)', [$name, $value]);
}

function reserved_stock(string $productId): int
{
    $r = one('SELECT COALESCE(SUM(oi.qty), 0) AS qty FROM order_items oi
              JOIN orders o ON o.id = oi.order_id
              WHERE oi.product_id = ? AND o.status <> ?', [$productId, 'Delivered']);
    return (int)($r['qty'] ?? 0);
}

/* ---------------- Shapes sent to the pages ---------------- */
function catalog(bool $includeHidden = true): array
{
    $cats = array_map(fn($c) => ['id' => (int)$c['id'], 'name' => $c['name'], 'img' => $c['image']],
        all('SELECT id, name, image FROM categories ORDER BY sort_order, id'));
    $sql = 'SELECT p.*, c.name AS category_name FROM products p LEFT JOIN categories c ON c.id = p.category_id'
        . ($includeHidden ? '' : ' WHERE p.active = 1') . ' ORDER BY p.sort_order, p.created_at, p.id';
    $products = array_map(function ($p) use ($includeHidden) {
        $stock = (int)$p['stock'];
        if (!$includeHidden) $stock = max(0, $stock - reserved_stock((string)$p['id']));
        return [
        'id' => $p['id'], 'name' => $p['name'], 'desc' => $p['description'], 'price' => (float)$p['price'],
        'stock' => $stock, 'cat' => $p['category_name'] ?? '', 'img' => $p['image'], 'cover' => (bool)$p['cover'],
        'popular' => (bool)$p['popular'], 'active' => (bool)$p['active'],
        ];
    }, all($sql));
    $payments = array_map(fn($p) => [
        'id' => $p['id'], 'name' => $p['name'], 'desc' => $p['description'], 'img' => $p['image'], 'enabled' => (bool)$p['enabled'],
    ], all('SELECT * FROM payment_methods ORDER BY sort_order, id'));
    return [
        'categories' => $cats,
        'products' => $products,
        'payments' => $payments,
        'settings' => [
            'deliveryFee' => (float)get_setting('delivery_fee', '10'),
            'announcement' => get_setting('announcement'),
            'banner' => get_setting('banner', 'images/banner.jpg') ?: 'images/banner.jpg',
        ],
    ];
}

function items_by(string $table, string $col, array $ids): array
{
    if (!$ids) return [];
    $marks = implode(',', array_fill(0, count($ids), '?'));
    $out = [];
    foreach (all("SELECT $col AS parent, product_id, product_name, price, qty FROM $table WHERE $col IN ($marks) ORDER BY id", array_values($ids)) as $i) {
        $out[$i['parent']][] = ['id' => $i['product_id'], 'name' => $i['product_name'], 'price' => (float)$i['price'], 'qty' => (int)$i['qty']];
    }
    return $out;
}

function orders_list(string $where = '', array $params = []): array
{
    $rows = all('SELECT * FROM orders ' . ($where ? "WHERE $where " : '') . 'ORDER BY created_at DESC, id DESC', $params);
    $items = items_by('order_items', 'order_id', array_column($rows, 'id'));
    return array_map(fn($o) => [
        'id' => $o['id'], 'date' => $o['order_date'], 'status' => $o['status'], 'payment' => $o['payment_id'],
        'fee' => (float)$o['delivery_fee'], 'items' => $items[$o['id']] ?? [],
        'customerId' => $o['customer_id'] === null ? null : (int)$o['customer_id'],
        'customer' => $o['customer_email'], 'customerName' => $o['customer_name'],
        'phone' => $o['phone'], 'address' => $o['address'],
    ], $rows);
}

function receipts_list(string $where = '', array $params = []): array
{
    $rows = all('SELECT * FROM receipts ' . ($where ? "WHERE $where " : '') . 'ORDER BY created_at DESC, id DESC', $params);
    $items = items_by('receipt_items', 'receipt_id', array_column($rows, 'id'));
    return array_map(fn($r) => [
        'id' => $r['id'], 'order' => $r['order_no'], 'date' => $r['receipt_date'], 'total' => (float)$r['total'],
        'method' => $r['method'], 'status' => $r['status'], 'items' => $items[$r['id']] ?? [],
        'customerId' => $r['customer_id'] === null ? null : (int)$r['customer_id'], 'customer' => $r['customer_email'],
    ], $rows);
}

function customer_public(array $c): array
{
    return [
        'id' => (int)$c['id'], 'first' => $c['first_name'], 'last' => $c['last_name'], 'username' => $c['username'],
        'email' => $c['email'], 'phone' => $c['phone'], 'address' => $c['address'], 'joined' => substr((string)$c['created_at'], 0, 10),
    ];
}

/* ---------------- Validation ---------------- */
function valid_email(string $e): bool { return (bool)preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]+$/', $e); }
function valid_phone(string $p): bool { return (bool)preg_match('/^\+?[\d\s-]{10,15}$/', $p); }
function slugify(string $s): string
{
    $s = strtolower(trim(preg_replace('/[^A-Za-z0-9]+/', '-', iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s) ?: $s), '-'));
    return $s !== '' ? substr($s, 0, 60) : 'item';
}
function unique_id(string $prefix, string $table, int $pad): string
{
    $n = (int)(one("SELECT COUNT(*) AS n FROM $table")['n'] ?? 0) + 1;
    do {
        $id = $prefix . str_pad((string)$n, $pad, '0', STR_PAD_LEFT);
        $n++;
    } while (one("SELECT id FROM $table WHERE id = ?", [$id]));
    return $id;
}

/* ---------------- Image uploads ----------------
   The admin page sends a picked photo as a data URL (already shrunk in the browser).
   We save it as a file in /uploads and keep only its path in the database. */
function save_image($value, string $prefix): string
{
    $value = is_string($value) ? trim($value) : '';
    if ($value === '') return '';
    if (preg_match('#^(images|uploads)/[A-Za-z0-9._-]+$#', $value)) return $value; // existing file, keep it
    if (!preg_match('#^data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$#', $value, $m)) fail('Unsupported image. Please upload a JPG, PNG or WebP picture.');
    $bin = base64_decode($m[2], true);
    if ($bin === false || strlen($bin) > 5 * 1024 * 1024) fail('The picture is too big (max 5 MB).');
    if (@getimagesizefromstring($bin) === false) fail('That file is not a valid picture.');
    $dir = dirname(__DIR__) . '/uploads';
    if (!is_dir($dir) && !@mkdir($dir, 0775, true)) fail('Cannot create the uploads folder. Check folder permissions.', 500);
    $ext = $m[1] === 'jpeg' ? 'jpg' : $m[1];
    $name = $prefix . '-' . date('Ymd-His') . '-' . bin2hex(random_bytes(4)) . '.' . $ext;
    if (@file_put_contents("$dir/$name", $bin) === false) fail('Cannot save the picture. Check that the uploads folder is writable.', 500);
    return "uploads/$name";
}
function delete_upload(?string $path): void
{
    if ($path && preg_match('#^uploads/[A-Za-z0-9._-]+$#', $path)) {
        $f = dirname(__DIR__) . '/' . $path;
        if (is_file($f)) @unlink($f);
    }
}

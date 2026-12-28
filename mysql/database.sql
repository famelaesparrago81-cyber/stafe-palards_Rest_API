-- =====================================================================
--  Sta.fe Palards Store — MySQL database
--  Import this file in phpMyAdmin (XAMPP):  Import > Choose file > Go
--  It creates the database `stafe_palards` with all tables and demo data.
--  WARNING: importing again DELETES the old data and starts fresh.
-- =====================================================================

DROP DATABASE IF EXISTS stafe_palards;
CREATE DATABASE stafe_palards CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE stafe_palards;

-- ---------- Accounts ----------
CREATE TABLE admins (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name     VARCHAR(100) NOT NULL DEFAULT 'Admin',
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE customers (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  first_name    VARCHAR(60)  NOT NULL,
  last_name     VARCHAR(60)  NOT NULL,
  username      VARCHAR(80)  NOT NULL UNIQUE,
  email         VARCHAR(120) NOT NULL UNIQUE,
  phone         VARCHAR(30)  NOT NULL,
  address       VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  pref_payment  VARCHAR(20)  NOT NULL DEFAULT 'cod',
  notif_order   TINYINT(1)   NOT NULL DEFAULT 1,
  notif_promo   TINYINT(1)   NOT NULL DEFAULT 1,
  notif_sms     TINYINT(1)   NOT NULL DEFAULT 0,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------- Login history (admin + customer) ----------
CREATE TABLE login_logs (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_type   VARCHAR(10)  NOT NULL,            -- 'admin' or 'customer'
  account_id  INT          NULL,                -- admins.id or customers.id (NULL when the login failed)
  login_name  VARCHAR(120) NOT NULL,            -- what was typed / the account name
  full_name   VARCHAR(130) NULL,
  status      VARCHAR(10)  NOT NULL,            -- 'success', 'failed' or 'logout'
  ip_address  VARCHAR(45)  NULL,
  user_agent  VARCHAR(255) NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_logs_time (created_at),
  INDEX idx_logs_type (user_type, status)
) ENGINE=InnoDB;

-- ---------- Catalog ----------
CREATE TABLE categories (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(30)  NOT NULL UNIQUE,
  image      VARCHAR(255) NOT NULL DEFAULT '',
  sort_order INT          NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE products (
  id          VARCHAR(80)   PRIMARY KEY,
  name        VARCHAR(60)   NOT NULL,
  description VARCHAR(120)  NOT NULL DEFAULT '',
  price       DECIMAL(10,2) NOT NULL DEFAULT 0,
  stock       INT           NOT NULL DEFAULT 0,
  category_id INT           NULL,
  image       VARCHAR(255)  NOT NULL DEFAULT '',
  cover       TINYINT(1)    NOT NULL DEFAULT 0,
  popular     TINYINT(1)    NOT NULL DEFAULT 0,
  active      TINYINT(1)    NOT NULL DEFAULT 1,
  sort_order  INT           NOT NULL DEFAULT 0,
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE payment_methods (
  id          VARCHAR(20)  PRIMARY KEY,
  name        VARCHAR(60)  NOT NULL,
  description VARCHAR(120) NOT NULL DEFAULT '',
  image       VARCHAR(255) NOT NULL DEFAULT '',
  enabled     TINYINT(1)   NOT NULL DEFAULT 1,
  sort_order  INT          NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE settings (
  name  VARCHAR(50) PRIMARY KEY,
  value TEXT        NOT NULL
) ENGINE=InnoDB;

-- ---------- Cart, orders, receipts ----------
CREATE TABLE cart_items (
  customer_id INT         NOT NULL,
  product_id  VARCHAR(80) NOT NULL,
  qty         INT         NOT NULL DEFAULT 1,
  PRIMARY KEY (customer_id, product_id),
  CONSTRAINT fk_cart_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_product  FOREIGN KEY (product_id)  REFERENCES products(id)  ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE orders (
  id             VARCHAR(30)   PRIMARY KEY,
  customer_id    INT           NULL,
  customer_email VARCHAR(120)  NOT NULL,
  customer_name  VARCHAR(130)  NOT NULL,
  phone          VARCHAR(30)   NOT NULL DEFAULT '',
  address        VARCHAR(255)  NOT NULL DEFAULT '',
  order_date     DATE          NOT NULL,
  status         VARCHAR(20)   NOT NULL DEFAULT 'Pending',
  payment_id     VARCHAR(20)   NOT NULL,
  delivery_fee   DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_orders_customer (customer_id),
  CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Name and price are copied at the time of the order, so editing or
-- deleting a product later never changes past orders.
CREATE TABLE order_items (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  order_id     VARCHAR(30)   NOT NULL,
  product_id   VARCHAR(80)   NOT NULL,
  product_name VARCHAR(60)   NOT NULL,
  price        DECIMAL(10,2) NOT NULL,
  qty          INT           NOT NULL,
  CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE receipts (
  id             VARCHAR(30)   PRIMARY KEY,
  order_no       VARCHAR(30)   NOT NULL,
  customer_id    INT           NULL,
  customer_email VARCHAR(120)  NOT NULL,
  receipt_date   DATE          NOT NULL,
  total          DECIMAL(10,2) NOT NULL,
  method         VARCHAR(60)   NOT NULL,
  status         VARCHAR(10)   NOT NULL DEFAULT 'Unpaid',
  created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_receipts_customer (customer_id),
  INDEX idx_receipts_order (order_no),
  CONSTRAINT fk_receipts_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE receipt_items (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  receipt_id   VARCHAR(30)   NOT NULL,
  product_id   VARCHAR(80)   NOT NULL,
  product_name VARCHAR(60)   NOT NULL,
  price        DECIMAL(10,2) NOT NULL,
  qty          INT           NOT NULL,
  CONSTRAINT fk_ritems_receipt FOREIGN KEY (receipt_id) REFERENCES receipts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Easy-to-read login history for phpMyAdmin:  SELECT * FROM v_login_history;
CREATE VIEW v_login_history AS
  SELECT id, created_at AS login_time, user_type, login_name, full_name, status, ip_address, user_agent
  FROM login_logs ORDER BY created_at DESC, id DESC;

-- =====================================================================
--  Demo data
--  Admin:    admin / admin1234
--  Customer: demo_customer / alem1234
--  These are local-only demo credentials; change them before deployment.
-- =====================================================================
INSERT INTO admins (username, password_hash, full_name) VALUES
  ('admin', '$2y$10$3GOzMq2yIC6HG29HwNX8xuMg3zfoKNIwl18u9QhqX9OkHAhG/XVQe', 'Store Admin');

INSERT INTO customers (id, first_name, last_name, username, email, phone, address, password_hash, created_at) VALUES
  (1, 'Demo', 'Customer', 'demo_customer', 'customer@example.invalid', '0000000000', 'Example Address',
   '$2y$10$b8gWtsadt.bPtu0JNe2nMORv1IHaQfmUNrCLJW7vO6bdkpxuM12oO', '2026-09-01 08:00:00');

INSERT INTO categories (id, name, image, sort_order) VALUES
  (1, 'Groceries',     'images/groceries.jpg',     1),
  (2, 'Beverages',     'images/beverages.jpg',     2),
  (3, 'Snacks',        'images/snacks.jpg',        3),
  (4, 'Personal Care', 'images/personal-care.jpg', 4),
  (5, 'Others',        '',                         5);

INSERT INTO products (id, name, description, price, stock, category_id, image, cover, popular, active, sort_order) VALUES
  ('noodles',  'Noodles',              'Lucky Me! Chicken na Chicken', 12.00, 20, 1, 'images/noodles.jpg',  0, 0, 1, 1),
  ('coke',     'Coke mismo',           'Coca-Cola 290ml',              30.00, 20, 2, 'images/coke.png',     0, 1, 1, 2),
  ('milo',     'Milo 240ml',           'Nestlé Milo powdered drink',   65.00, 20, 2, 'images/milo.jpg',     0, 1, 1, 3),
  ('pandesal', 'Bread (Pandesal)',     'Freshly baked, 10 pcs',        30.00, 20, 1, 'images/pandesal.jpg', 1, 1, 1, 4),
  ('eggs',     'Eggs (12 pcs)',        'Medium size, 1 tray of 12',    110.00, 20, 1, 'images/eggs.jpg',    1, 1, 1, 5),
  ('datuputi', 'Datu Puti Vinegar',    '1 liter bottle',               40.00, 20, 1, 'images/datuputi.jpg', 0, 0, 1, 6),
  ('tide',     'Tide Detergent',       'Powder, twin sachet pack',     15.00, 20, 5, 'images/tide.jpg',     0, 0, 1, 7),
  ('colgate',  'Toothpaste (Colgate)', 'Maximum Cavity Protection',    90.00, 20, 4, 'images/colgate.jpg',  0, 0, 1, 8);

INSERT INTO payment_methods (id, name, description, image, enabled, sort_order) VALUES
  ('cod',   'Cash on Delivery', 'Pay when you receive your order',    'images/cod.png',      1, 1),
  ('gcash', 'GCash',            'Pay using GCash',                    'images/gcash.png',    1, 2),
  ('bank',  'Bank Transfer',    'Pay via bank transfer',              'images/bank.png',     1, 3),
  ('store', 'Pay at Store',     'Pay when you pick up at the store.', 'images/storepay.jpg', 1, 4);

INSERT INTO settings (name, value) VALUES
  ('delivery_fee', '10'),
  ('announcement', 'Fresh pandesal is baked every morning at 5:00 AM.'),
  ('banner',       'images/banner.jpg');

INSERT INTO cart_items (customer_id, product_id, qty) VALUES (1, 'coke', 1), (1, 'pandesal', 1);

INSERT INTO orders (id, customer_id, customer_email, customer_name, phone, address, order_date, status, payment_id, delivery_fee, created_at) VALUES
  ('ORD-20260918-001', 1, 'customer@example.invalid', 'Demo Customer', '0000000000', 'Example Address', '2026-09-18', 'Out for Delivery', 'cod',   10, '2026-09-18 09:00:00'),
  ('ORD-20260908-014', 1, 'customer@example.invalid', 'Demo Customer', '0000000000', 'Example Address', '2026-09-08', 'Processing',       'gcash', 10, '2026-09-08 09:00:00'),
  ('ORD-20260905-007', 1, 'customer@example.invalid', 'Demo Customer', '0000000000', 'Example Address', '2026-09-05', 'Delivered',        'cod',   10, '2026-09-05 09:00:00');

INSERT INTO order_items (order_id, product_id, product_name, price, qty) VALUES
  ('ORD-20260918-001', 'coke',     'Coke mismo',           30.00,  1),
  ('ORD-20260918-001', 'pandesal', 'Bread (Pandesal)',     30.00,  1),
  ('ORD-20260908-014', 'milo',     'Milo 240ml',           65.00,  1),
  ('ORD-20260908-014', 'eggs',     'Eggs (12 pcs)',        110.00, 1),
  ('ORD-20260908-014', 'tide',     'Tide Detergent',       15.00,  1),
  ('ORD-20260905-007', 'colgate',  'Toothpaste (Colgate)', 75.00,  1);

INSERT INTO receipts (id, order_no, customer_id, customer_email, receipt_date, total, method, status, created_at) VALUES
  ('RCP-001', 'ORD-001', 1, 'customer@example.invalid', '2026-10-12', 130.00, 'Cash on Pickup', 'Paid', '2026-10-12 09:00:00'),
  ('RCP-002', 'ORD-002', 1, 'customer@example.invalid', '2026-10-10', 245.00, 'GCash',          'Paid', '2026-10-10 09:00:00'),
  ('RCP-003', 'ORD-003', 1, 'customer@example.invalid', '2026-10-08', 85.00,  'Cash on Pickup', 'Paid', '2026-10-08 09:00:00');

INSERT INTO receipt_items (receipt_id, product_id, product_name, price, qty) VALUES
  ('RCP-001', 'colgate',  'Toothpaste (Colgate)', 90.00,  1),
  ('RCP-001', 'datuputi', 'Datu Puti Vinegar',    40.00,  1),
  ('RCP-002', 'eggs',     'Eggs (12 pcs)',        110.00, 1),
  ('RCP-002', 'milo',     'Milo 240ml',           65.00,  1),
  ('RCP-002', 'datuputi', 'Datu Puti Vinegar',    40.00,  1),
  ('RCP-002', 'coke',     'Coke mismo',           30.00,  1),
  ('RCP-003', 'coke',     'Coke mismo',           30.00,  1),
  ('RCP-003', 'datuputi', 'Datu Puti Vinegar',    40.00,  1),
  ('RCP-003', 'tide',     'Tide Detergent',       15.00,  1);

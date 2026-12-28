# Database Design

The database is normalized into account, catalog, cart, transaction, receipt and audit entities.

- `admins` and `customers` hold separate role accounts.
- `categories` and `products` form the catalog.
- `payment_methods` and `settings` hold store configuration.
- `cart_items` is keyed by customer and product.
- `orders` and `order_items` preserve transaction snapshots.
- `receipts` and `receipt_items` record payments.
- `login_logs` records authentication activity.

Foreign keys preserve cart and receipt ownership; order and receipt customer foreign keys use `SET NULL` so transaction history remains after account deletion.

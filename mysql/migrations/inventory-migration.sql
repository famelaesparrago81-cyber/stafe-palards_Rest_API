-- Run once on an existing store database to enable product inventory.
-- Existing products start at 0 stock; enter the actual quantities in Admin > Products.
ALTER TABLE products
  ADD COLUMN stock INT NOT NULL DEFAULT 0 AFTER price;

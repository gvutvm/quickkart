-- ==============================================================================
-- QuickKart V3: Seed Categories & Products
-- ==============================================================================

INSERT INTO categories (name, slug, display_order) VALUES
    ('Dairy & Breakfast', 'dairy-breakfast', 1),
    ('Fresh Fruits & Vegetables', 'fruits-vegetables', 2),
    ('Bakery & Breads', 'bakery-breads', 3),
    ('Snacks & Beverages', 'snacks-beverages', 4);

INSERT INTO products (sku, barcode, name, description, category_id, unit, mrp_paise, selling_price_paise, tax_rate_percent) VALUES
    ('DAIRY-MILK-AMUL-500', '8901262010011', 'Amul Taaza Toned Milk', 'Fresh pasteurized toned milk', 1, '500 ml', 3200, 3000, 0.00),
    ('DAIRY-CURD-AMUL-400', '8901262010028', 'Amul Dahi Pasteurized Curd', 'Thick and creamy dahi', 1, '400 g', 3500, 3500, 0.00),
    ('BAKERY-BREAD-HARVEST-400', '8901725181201', 'Harvest Gold White Bread', 'Soft sandwich bread', 3, '400 g', 4500, 4500, 5.00),
    ('PRODUCE-BANANA-ROBUSTA-1KG', '8906000000010', 'Robusta Bananas', 'Fresh bananas 1kg pack', 2, '1 kg', 6000, 5200, 0.00),
    ('SNACKS-CHIPS-LAYS-CLASSIC', '8901491101838', 'Lays Classic Salted Potato Chips', 'Crispy salted potato wafers', 4, '50 g', 2000, 2000, 12.00);

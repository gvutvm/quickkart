-- ==============================================================================
-- QuickKart V4: Seed Stores, Assignments & Store Inventory
-- ==============================================================================

INSERT INTO stores (name, code, address_line, city, pincode, latitude, longitude, service_radius_meters, status) VALUES
    ('QuickKart Koramangala Dark Store', 'STORE-BLR-001', '80 Feet Road, 4th Block, Koramangala', 'Bengaluru', '560034', 12.9345330, 77.6265790, 5000, 'ACTIVE'),
    ('QuickKart Indiranagar Dark Store', 'STORE-BLR-002', '100 Feet Road, HAL 2nd Stage, Indiranagar', 'Bengaluru', '560038', 12.9718910, 77.6411540, 5000, 'ACTIVE');

-- Store Managers
INSERT INTO users (phone_number, email, password_hash, full_name, status) VALUES
    ('+919000000002', 'manager.koramangala@quickkart.internal', '$2a$12$e8q4vQ7v1eL.z2i0C8i19Onz7F17G7YxX1eZ4M5W2b8P3Q5R6S7Tu', 'Koramangala Store Manager', 'ACTIVE'),
    ('+919000000003', 'manager.indiranagar@quickkart.internal', '$2a$12$e8q4vQ7v1eL.z2i0C8i19Onz7F17G7YxX1eZ4M5W2b8P3Q5R6S7Tu', 'Indiranagar Store Manager', 'ACTIVE');

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u, roles r
WHERE u.phone_number IN ('+919000000002', '+919000000003') AND r.name = 'ROLE_STORE_MANAGER';

INSERT INTO store_manager_assignments (user_id, store_id)
SELECT u.id, s.id FROM users u, stores s
WHERE u.phone_number = '+919000000002' AND s.code = 'STORE-BLR-001';

INSERT INTO store_manager_assignments (user_id, store_id)
SELECT u.id, s.id FROM users u, stores s
WHERE u.phone_number = '+919000000003' AND s.code = 'STORE-BLR-002';

-- Initial Inventory
INSERT INTO store_inventory (store_id, product_id, on_hand_quantity, reserved_quantity, reorder_threshold)
SELECT s.id, p.id, 50, 0, 10 FROM stores s, products p;

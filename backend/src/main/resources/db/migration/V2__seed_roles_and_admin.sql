-- ==============================================================================
-- QuickKart V2: Seed Roles and Initial Super Admin
-- ==============================================================================

INSERT INTO roles (name, description) VALUES
    ('ROLE_CUSTOMER', 'Registered customer able to browse catalogue, cart and place orders'),
    ('ROLE_DELIVERY_PARTNER', 'Delivery rider handling order pickups and doorstep delivery'),
    ('ROLE_STORE_MANAGER', 'Dark store manager managing orders, picking, packing and inventory'),
    ('ROLE_ADMIN', 'Platform administrator managing dark stores, catalogue, users and audit');

-- Initial Bootstrap Admin Account (Password: Admin@QuickKart2026)
INSERT INTO users (phone_number, email, password_hash, full_name, status) VALUES
    ('+919000000001', 'admin@quickkart.internal', '$2a$12$e8q4vQ7v1eL.z2i0C8i19Onz7F17G7YxX1eZ4M5W2b8P3Q5R6S7Tu', 'Super Administrator', 'ACTIVE');

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u, roles r
WHERE u.phone_number = '+919000000001' AND r.name = 'ROLE_ADMIN';

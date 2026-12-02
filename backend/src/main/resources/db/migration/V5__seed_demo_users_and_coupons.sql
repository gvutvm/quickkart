-- ==============================================================================
-- QuickKart V5: Seed Demo Customers, Delivery Partners & Coupons
-- ==============================================================================

-- Demo Customers
INSERT INTO users (phone_number, email, password_hash, full_name, status) VALUES
    ('+919876543210', 'customer.demo@quickkart.internal', '$2a$12$e8q4vQ7v1eL.z2i0C8i19Onz7F17G7YxX1eZ4M5W2b8P3Q5R6S7Tu', 'Aarav Patel', 'ACTIVE'),
    ('+919876543211', 'customer.priya@quickkart.internal', '$2a$12$e8q4vQ7v1eL.z2i0C8i19Onz7F17G7YxX1eZ4M5W2b8P3Q5R6S7Tu', 'Priya Sharma', 'ACTIVE');

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u, roles r
WHERE u.phone_number IN ('+919876543210', '+919876543211') AND r.name = 'ROLE_CUSTOMER';

INSERT INTO addresses (customer_id, label, recipient_name, recipient_phone, flat_house_no, building_street, landmark, city, state, pincode, latitude, longitude, is_default)
SELECT u.id, 'Home', 'Aarav Patel', '+919876543210', 'Flat 402, Green Glen', 'Outer Ring Road, Bellandur', 'Near EcoSpace', 'Bengaluru', 'Karnataka', '560103', 12.9279230, 77.6800150, TRUE
FROM users u WHERE u.phone_number = '+919876543210';

-- Demo Delivery Partner
INSERT INTO users (phone_number, email, password_hash, full_name, status) VALUES
    ('+919111122222', 'rider.vikram@quickkart.internal', '$2a$12$e8q4vQ7v1eL.z2i0C8i19Onz7F17G7YxX1eZ4M5W2b8P3Q5R6S7Tu', 'Vikram Singh', 'ACTIVE');

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u, roles r
WHERE u.phone_number = '+919111122222' AND r.name = 'ROLE_DELIVERY_PARTNER';

INSERT INTO delivery_partner_profiles (user_id, vehicle_type, vehicle_number, is_online, is_busy, verification_status, current_latitude, current_longitude, last_location_time)
SELECT u.id, 'EV_SCOOTER', 'KA-01-EQ-9988', TRUE, FALSE, 'VERIFIED', 12.9350000, 77.6250000, CURRENT_TIMESTAMP
FROM users u WHERE u.phone_number = '+919111122222';

-- Demo Coupons
INSERT INTO coupons (code, discount_type, discount_value, min_order_value_paise, max_discount_paise, valid_from, valid_until, is_active) VALUES
    ('WELCOME50', 'PERCENTAGE', 50, 20000, 10000, CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP + INTERVAL '30 days', TRUE),
    ('FLAT30', 'FIXED_AMOUNT', 3000, 15000, 3000, CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP + INTERVAL '30 days', TRUE);

-- ==============================================================================
-- QuickKart V6: Rider & Admin Lookup Indexes
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_delivery_assignments_partner_status
    ON delivery_assignments(partner_id, status);

CREATE INDEX IF NOT EXISTS idx_delivery_assignments_order_status
    ON delivery_assignments(order_id, status);

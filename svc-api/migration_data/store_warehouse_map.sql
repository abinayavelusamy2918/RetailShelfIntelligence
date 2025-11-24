INSERT INTO store_warehouse_map (store_id, warehouse_id, priority, distance_km, avg_delivery_hours, is_active) VALUES ('SG001', 'SG_WAREHOUSE_01', 1, 15.5, 4, 1) ON CONFLICT DO NOTHING;

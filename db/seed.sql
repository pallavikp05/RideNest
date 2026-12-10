-- Reference fleet & cluster seed for RideNest (no dummy rider bookings seeded).

INSERT INTO users (id, email, full_name, role)
VALUES
  ('seed_driver_ramesh', 'ramesh.driver@ridenest.local', 'Ramesh Kumar', 'driver'),
  ('seed_driver_arjun', 'arjun.driver@ridenest.local', 'Arjun Gowda', 'driver'),
  ('seed_driver_suresh', 'suresh.driver@ridenest.local', 'Suresh Babu', 'driver'),
  ('seed_driver_karthik', 'karthik.driver@ridenest.local', 'Karthik N.', 'driver')
ON CONFLICT (id) DO NOTHING;

INSERT INTO village_clusters (id, name, villages, center_lat, center_lng, market_days, corridors)
VALUES
  ('north-zone', 'North Zone Cluster', ARRAY['North', 'Hebbal', 'Yelahanka'], 13.0358, 77.5970, ARRAY[1, 4], ARRAY['north-corridor', 'south-corridor']),
  ('central-zone', 'Central Zone Cluster', ARRAY['Central', 'Majestic', 'MG Road'], 12.9716, 77.5946, ARRAY[2, 5], ARRAY['east-corridor', 'west-corridor']),
  ('south-zone', 'South Zone Cluster', ARRAY['South', 'Koramangala', 'Jayanagar'], 12.9352, 77.6245, ARRAY[3, 6], ARRAY['south-corridor', 'ring-road-corridor'])
ON CONFLICT (id) DO NOTHING;

INSERT INTO drivers (id, user_id, name, phone, vehicle_type, vehicle_number, seat_capacity, current_cluster_id, current_lat, current_lng, is_available, likely_empty_return)
VALUES
  ('drv_ramesh', 'seed_driver_ramesh', 'Ramesh Kumar', '+91 98450 11223', 'auto', 'KA 05 RN 4821', 3, 'central-zone', 12.9716, 77.5946, TRUE, TRUE),
  ('drv_arjun', 'seed_driver_arjun', 'Arjun Gowda', '+91 98450 22334', 'bike', 'KA 05 RN 1184', 1, 'north-zone', 13.0250, 77.5920, TRUE, FALSE),
  ('drv_suresh', 'seed_driver_suresh', 'Suresh Babu', '+91 98450 33445', 'car', 'KA 05 RN 9042', 4, 'south-zone', 12.9352, 77.6245, TRUE, TRUE),
  ('drv_karthik', 'seed_driver_karthik', 'Karthik N.', '+91 98450 44556', 'xl', 'KA 05 RN 7710', 6, 'central-zone', 12.9610, 77.6380, TRUE, TRUE)
ON CONFLICT (id) DO NOTHING;

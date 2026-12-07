-- ============================================================================
-- Explicit Demo Dataset Seed (is_demo = true)
-- Run manually after migrations for demonstration or QA environments.
-- ============================================================================

insert into public.restaurants (
  id, name, slug, hero_image_url, welcome_message, currency,
  tax_rate_percent, service_charge_percent, gst_number, address, phone,
  status, subscription_plan_id, subscription_status, is_demo
) values (
  '10000000-0000-4000-8000-000000000001',
  'Grand Palace Hotel & Courtyard',
  'grand-palace-hotel',
  '/images/hero-dining.jpg',
  'Modern regional Indian & Asian dining crafted fresh to order. Scan, dine & pace your courses.',
  'INR',
  5.00,
  0.00,
  '29AABCV4829L1Z5',
  '14 Lavelle Courtyard, Bengaluru 560001',
  '+91 80 4112 8890',
  'active',
  '00000000-0000-4000-8000-000000000102',
  'active',
  true
) on conflict (id) do nothing;

insert into public.tables (id, restaurant_id, table_number, label, zone, capacity, qr_token, qr_version, status, pos_x, pos_y)
select
  ('30000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
  '10000000-0000-4000-8000-000000000001',
  lpad(n::text, 2, '0'),
  'Table ' || lpad(n::text, 2, '0'),
  case when n <= 5 then 'Main Courtyard' when n <= 9 then 'Emerald Lounge' else 'Garden Patio' end,
  case when n % 4 = 0 then 6 when n % 2 = 0 then 4 else 2 end,
  'vsc-qr-table-' || lpad(n::text, 2, '0') || '-v1',
  1,
  'available',
  (n - 1) % 4,
  (n - 1) / 4
from generate_series(1, 12) as n
on conflict (id) do nothing;

insert into public.menu_categories (id, restaurant_id, name, slug, default_course, sort_order) values
  ('50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Starters', 'starters', 'starters', 1),
  ('50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Main Course', 'main-course', 'main_course', 2),
  ('50000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'Indian', 'indian', 'main_course', 3),
  ('50000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'Chinese', 'chinese', 'starters', 4),
  ('50000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'South Indian', 'south-indian', 'main_course', 5),
  ('50000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', 'Beverages', 'beverages', 'starters', 6),
  ('50000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001', 'Desserts', 'desserts', 'desserts', 7)
on conflict (id) do nothing;

insert into public.menu_items (id, restaurant_id, category_id, name, description, price, image_url, dietary_type, course_type, prep_time_minutes, is_available, is_featured, is_popular, sort_order) values
  ('60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 'Smoked Paneer Tikka', 'Charcoal-roasted malai cottage cheese marinated in Kashmiri chili and cumin.', 340.00, '/images/menu/paneer-tikka.jpg', 'veg', 'starters', 14, true, true, true, 1),
  ('60000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000004', 'Crispy Veg Manchurian', 'Vegetable dumplings tossed in aged soy, burnt garlic and spring onion reduction.', 295.00, '/images/menu/veg-manchurian.jpg', 'vegan', 'starters', 12, true, false, true, 2),
  ('60000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002', 'Paneer Butter Masala', 'Simmered heirloom tomato and cashew makhani gravy finished with cultured butter.', 380.00, '/images/menu/paneer-butter-masala.jpg', 'veg', 'main_course', 18, true, true, true, 3),
  ('60000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000003', 'Tandoori Butter Roti', 'Whole wheat flatbread baked crisp in clay tandoor.', 55.00, '/images/menu/paneer-butter-masala.jpg', 'veg', 'main_course', 6, true, false, true, 4),
  ('60000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000007', 'Warm Saffron Gulab Jamun', 'Golden khoya dumplings in rose-cardamom syrup with roasted pistachios.', 195.00, '/images/menu/gulab-jamun.jpg', 'veg', 'desserts', 8, true, true, true, 5)
on conflict (id) do nothing;

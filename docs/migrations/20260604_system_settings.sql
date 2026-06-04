-- Seed system settings with defaults
INSERT INTO system_settings (key, value) VALUES
('general', '{"site_name": "Gia Phả OS", "timezone": "Asia/Ho_Chi_Minh", "theme": "system"}'::jsonb),
('localization', '{"locale": "vi", "date_format": "DD/MM/YYYY", "time_format": "HH:mm", "number_format": "vi"}'::jsonb),
('currency', '{"code": "VND", "decimal_places_vnd": 0, "decimal_places_default": 2, "symbol_position": "suffix"}'::jsonb),
('calendar', '{"default_view": "both_primary_solar", "lunar_enabled": true, "lunar_region": "VN"}'::jsonb)
ON CONFLICT (key) DO NOTHING;
-- Migration: v2.2.0-admin-units
-- Created: 2026-03-30
-- Description: Vietnamese administrative units (tỉnh + xã, 2-tier, no huyện per 2025 reform)

-- ============================================================
-- 1. provinces
-- ============================================================
CREATE TABLE IF NOT EXISTS provinces (
  id    SMALLINT PRIMARY KEY,
  name  TEXT     NOT NULL,
  code  TEXT     NOT NULL UNIQUE
);

-- ============================================================
-- 2. communes
-- ============================================================
CREATE TABLE IF NOT EXISTS communes (
  id          INTEGER  PRIMARY KEY,
  province_id SMALLINT NOT NULL REFERENCES provinces(id) ON DELETE CASCADE,
  name        TEXT     NOT NULL,
  code        TEXT     NOT NULL,
  type        TEXT     NOT NULL CHECK (type IN ('xa', 'phuong', 'thi-tran'))
);

CREATE INDEX IF NOT EXISTS idx_communes_province_id ON communes (province_id);

-- ============================================================
-- 3. Extend persons table
-- ============================================================
ALTER TABLE persons
  ADD COLUMN IF NOT EXISTS birth_province_id     SMALLINT REFERENCES provinces(id),
  ADD COLUMN IF NOT EXISTS birth_commune_id      INTEGER  REFERENCES communes(id),
  ADD COLUMN IF NOT EXISTS residence_province_id SMALLINT REFERENCES provinces(id),
  ADD COLUMN IF NOT EXISTS residence_commune_id  INTEGER  REFERENCES communes(id);

-- ============================================================
-- 4. RLS
-- ============================================================
ALTER TABLE provinces ENABLE ROW LEVEL SECURITY;
ALTER TABLE communes  ENABLE ROW LEVEL SECURITY;

CREATE POLICY "provinces_select_all" ON provinces FOR SELECT USING (true);
CREATE POLICY "communes_select_all"  ON communes  FOR SELECT USING (true);

CREATE POLICY "provinces_admin_write" ON provinces
  FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "communes_admin_write" ON communes
  FOR ALL USING (auth.role() = 'service_role');

-- ============================================================
-- 5. Fallback seed data (~5 provinces, ~10 communes) for testing
-- ============================================================
INSERT INTO provinces (id, name, code) VALUES
  (1,  'Hà Nội',          'ha-noi'),
  (79, 'Hồ Chí Minh',     'ho-chi-minh'),
  (48, 'Đà Nẵng',         'da-nang'),
  (31, 'Hải Phòng',       'hai-phong'),
  (92, 'Cần Thơ',         'can-tho')
ON CONFLICT (id) DO NOTHING;

INSERT INTO communes (id, province_id, name, code, type) VALUES
  (10001, 1,  'Phường Hoàn Kiếm',    'hoan-kiem',     'phuong'),
  (10002, 1,  'Phường Ba Đình',      'ba-dinh',       'phuong'),
  (10003, 1,  'Xã Đông Anh',         'dong-anh',      'xa'),
  (79001, 79, 'Phường Bến Nghé',     'ben-nghe',      'phuong'),
  (79002, 79, 'Phường Phú Nhuận',    'phu-nhuan',     'phuong'),
  (79003, 79, 'Thị trấn Củ Chi',     'cu-chi',        'thi-tran'),
  (48001, 48, 'Phường Hải Châu',     'hai-chau',      'phuong'),
  (48002, 48, 'Phường Thanh Khê',    'thanh-khe',     'phuong'),
  (31001, 31, 'Phường Hồng Bàng',    'hong-bang',     'phuong'),
  (92001, 92, 'Phường Ninh Kiều',    'ninh-kieu',     'phuong')
ON CONFLICT (id) DO NOTHING;

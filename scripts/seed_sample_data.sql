-- ============================================================
-- Gia Phả OS — seed_sample_data.sql
-- Tạo dữ liệu mẫu 5 đời (cụ kỵ → chắt → chít)
-- + platform admin: admin@example.com / Test12345! (local/dev only — never run on production)
-- ============================================================

DO $$
DECLARE
  -- User IDs
  v_admin_id  UUID := '00000000-0000-0000-0000-000000000010';
  v_test_id    UUID := '00000000-0000-0000-0000-000000000001';
  v_family_id  UUID := '00000000-0000-0000-0000-000000000002';

  -- Đời 1 - Cụ kỵ
  p1_1 UUID := '10000000-0000-0000-0000-000000000001';
  p1_2 UUID := '10000000-0000-0000-0000-000000000002';
  -- Đời 2 - Kỵ
  p2_1 UUID := '10000000-0000-0000-0000-000000000003';
  p2_2 UUID := '10000000-0000-0000-0000-000000000004';
  -- Đời 3 - Ông bà
  p3_1 UUID := '10000000-0000-0000-0000-000000000005';
  p3_2 UUID := '10000000-0000-0000-0000-000000000006';
  p3_3 UUID := '10000000-0000-0000-0000-000000000007';
  p3_4 UUID := '10000000-0000-0000-0000-000000000008';
  -- Đời 4 - Cha mẹ
  p4_1 UUID := '10000000-0000-0000-0000-000000000009';
  p4_2 UUID := '10000000-0000-0000-0000-000000000010';
  p4_3 UUID := '10000000-0000-0000-0000-000000000011';
  -- Đời 5 - Con
  p5_1 UUID := '10000000-0000-0000-0000-000000000012';
  p5_2 UUID := '10000000-0000-0000-0000-000000000013';
  p5_3 UUID := '10000000-0000-0000-0000-000000000014';
  p5_4 UUID := '10000000-0000-0000-0000-000000000015';
  -- Đời 6 - Chắt
  p6_1 UUID := '10000000-0000-0000-0000-000000000016';
  p6_2 UUID := '10000000-0000-0000-0000-000000000017';
  -- Đời 7 - Chít
  p7_1 UUID := '10000000-0000-0000-0000-000000000018';

  -- Branch & events
  v_branch_id UUID := '20000000-0000-0000-0000-000000000001';
  v_event_id  UUID := '30000000-0000-0000-0000-000000000001';
  v_grave_id  UUID := '40000000-0000-0000-0000-000000000001';

  v_admin_hash TEXT := '$2b$12$mnc9hgICW2wds0UUPlHE2eVapsTreGbNxF3IJmsT1QeyFxlDBm5oO';
  v_test_hash  TEXT := '$2b$12$mnc9hgICW2wds0UUPlHE2eVapsTreGbNxF3IJmsT1QeyFxlDBm5oO';
BEGIN

  -- ============================================================
  -- 1. USERS & FAMILY
  -- ============================================================
  INSERT INTO auth_users (id, email, password_hash) VALUES (v_admin_id, 'admin@example.com', v_admin_hash)
  ON CONFLICT (email) DO NOTHING;

  INSERT INTO profiles (id, role, is_active, account_status)
  VALUES (v_admin_id, 'admin', true, 'active')
  ON CONFLICT (id) DO UPDATE SET role='admin', is_active=true, account_status='active';

  INSERT INTO auth_users (id, email, password_hash) VALUES (v_test_id, 'test@test.com', v_test_hash)
  ON CONFLICT (email) DO NOTHING;

  INSERT INTO profiles (id, role, is_active, account_status)
  VALUES (v_test_id, 'member', true, 'active')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO families (id, name, slug, created_by, is_public, status)
  VALUES (v_family_id, 'Gia Phả Nguyễn', 'gia-pha-nguyen', v_admin_id, true, 'active')
  ON CONFLICT (id) DO UPDATE SET name='Gia Phả Nguyễn', created_by=v_admin_id;

  INSERT INTO family_members (id, family_id, user_id, role)
  VALUES (gen_random_uuid(), v_family_id, v_admin_id, 'owner')
  ON CONFLICT (family_id, user_id) DO UPDATE SET role='owner';

  -- Test user link to family
  INSERT INTO family_members (id, family_id, user_id, role)
  VALUES (gen_random_uuid(), v_family_id, v_test_id, 'editor')
  ON CONFLICT (family_id, user_id) DO NOTHING;

  -- ============================================================
  -- 2. PERSONS
  -- Columns: id, full_name, gender, birth_year, birth_month, birth_day,
  --          death_year, death_month, death_day, is_deceased, is_in_law,
  --          birth_order, generation, place_of_birth, note
  --          (16 columns total — NO occupation_detail)
  -- ============================================================

  -- Đời 1: Cụ kỵ (sinh ~1895, mất ~1975)
  INSERT INTO persons (id, full_name, gender, birth_year, birth_month, birth_day, death_year, death_month, death_day, is_deceased, is_in_law, birth_order, generation, place_of_birth, note)
  VALUES
    (p1_1, 'Nguyễn Cụ Kỵ',   'male',   1895,  5, 12, 1975, 11, 28, true,  false, 1, 1, 'Bắc Ninh', 'Cụ kỵ — khởi thủy dòng họ Nguyễn'),
    (p1_2, 'Trần Thị Cụ',     'female', 1898,  8, 03, 1980,  3, 15, true,  true,  1, 1, 'Bắc Ninh', 'Vợ cụ kỵ, từ họ Trần');

  -- Đời 2: Kỵ (sinh ~1920)
  INSERT INTO persons (id, full_name, gender, birth_year, birth_month, birth_day, death_year, death_month, death_day, is_deceased, is_in_law, birth_order, generation, place_of_birth, note)
  VALUES
    (p2_1, 'Nguyễn Kỵ',       'male',   1920,  7, 19, 2005,  9, 10, true,  false, 1, 2, 'Bắc Ninh', 'Kỵ — con cụ kỵ, còn sống 1 người'),
    (p2_2, 'Lê Thị Kỵ',       'female', 1923,  2, 25, NULL, NULL, NULL, false, true,  1, 2, 'Hải Dương', 'Vợ kỵ, từ họ Lê, còn sống (103 tuổi)');

  -- Đời 3: Ông bà (sinh ~1945)
  INSERT INTO persons (id, full_name, gender, birth_year, birth_month, birth_day, is_deceased, is_in_law, birth_order, generation, place_of_birth, note)
  VALUES
    (p3_1, 'Nguyễn Ông Hai',  'male',   1945,  3, 08, false, false, 1, 3, 'Bắc Ninh', 'Ông Hai — con cả của kỵ, nghề nông'),
    (p3_2, 'Phạm Thị Bà',     'female', 1948,  9, 15, false, true,  1, 3, 'Hà Nội',   'Vợ ông Hai, từ họ Phạm'),
    (p3_3, 'Nguyễn Bà Tư',   'female', 1948, 12, 02, false, false, 2, 3, 'Bắc Ninh', 'Con gái thứ hai của kỵ'),
    (p3_4, 'Nguyễn Ông Út',  'male',   1950,  6, 30, false, false, 3, 3, 'Bắc Ninh', 'Ông Út — con út của kỵ, nghề giáo');

  -- Đời 4: Cha mẹ (sinh ~1970)
  INSERT INTO persons (id, full_name, gender, birth_year, birth_month, birth_day, is_deceased, is_in_law, birth_order, generation, place_of_birth, note)
  VALUES
    (p4_1, 'Nguyễn Văn Cha', 'male',   1970,  1, 15, false, false, 1, 4, 'Bắc Ninh', 'Cha — con cả của ông Hai, kỹ sư xây dựng'),
    (p4_2, 'Vũ Thị Mẹ',      'female', 1972, 11, 22, false, true,  1, 4, 'Nam Định', 'Vợ cha, từ họ Vũ, cô giáo'),
    (p4_3, 'Nguyễn Văn Chú', 'male',   1975,  4, 10, false, false, 2, 4, 'Bắc Ninh', 'Chú — con thứ hai ông Hai');

  -- Đời 5: Con (sinh ~1995)
  INSERT INTO persons (id, full_name, gender, birth_year, birth_month, birth_day, is_deceased, is_in_law, birth_order, generation, place_of_birth, note)
  VALUES
    (p5_1, 'Nguyễn Văn Con Cả',    'male',   1995, 8, 20, false, false, 1, 5, 'Hà Nội',   'Con cả — cháu nội, lập trình viên'),
    (p5_2, 'Nguyễn Thị Con Gái',    'female', 1998, 3, 14, false, false, 2, 5, 'Hà Nội',   'Con gái — chị hai'),
    (p5_3, 'Nguyễn Văn Cháu Chú',  'male',   2000, 7, 07, false, false, 1, 5, 'Bắc Ninh', 'Cháu chú — anh họ'),
    (p5_4, 'Nguyễn Thị Cháu Gái',   'female', 2003, 10, 30, false, false, 2, 5, 'Bắc Ninh', 'Cháu gái chú');

  -- Đời 6: Chắt (sinh ~2020)
  INSERT INTO persons (id, full_name, gender, birth_year, birth_month, birth_day, is_deceased, is_in_law, birth_order, generation, place_of_birth, note)
  VALUES
    (p6_1, 'Nguyễn Văn Chắt Một', 'male',   2020, 5, 25, false, false, 1, 6, 'Hà Nội',   'Chắt — con anh Con Cả'),
    (p6_2, 'Nguyễn Thị Chắt Gái',  'female', 2022, 9, 12, false, false, 2, 6, 'Hà Nội',   'Chắt gái — con gái anh Con Cả');

  -- Đời 7: Chít (sinh ~2024)
  INSERT INTO persons (id, full_name, gender, birth_year, birth_month, birth_day, is_deceased, is_in_law, birth_order, generation, place_of_birth, note)
  VALUES
    (p7_1, 'Nguyễn Văn Chít', 'male', 2024, 2, 18, false, false, 1, 7, 'Hà Nội', 'Chít — cháu nội của chắt Một');

  -- ============================================================
  -- 3. BRANCHES (chi/họ)
  -- ============================================================
  INSERT INTO branches (id, name, description, root_person_id, display_order, color, icon, created_by)
  VALUES (v_branch_id, 'Chi Chính', 'Chi chính của dòng họ Nguyễn khởi từ cụ kỵ Nguyễn Cụ Kỵ', p1_1, 1, '#dc2626', '🌳', v_admin_id)
  ON CONFLICT (id) DO NOTHING;

  UPDATE persons SET branch_id = v_branch_id WHERE id IN (
    p1_1, p1_2, p2_1, p2_2, p3_1, p3_2, p3_3, p3_4,
    p4_1, p4_2, p4_3, p5_1, p5_2, p5_3, p5_4, p6_1, p6_2, p7_1
  );

  -- ============================================================
  -- 4. RELATIONSHIPS
  -- ============================================================
  -- Hôn nhân: type='marriage', person_a + person_b
  INSERT INTO relationships (type, person_a, person_b, marriage_order, marriage_start_year) VALUES
    ('marriage', p1_1, p1_2, 1, 1918),
    ('marriage', p2_1, p2_2, 1, 1942),
    ('marriage', p3_1, p3_2, 1, 1968),
    ('marriage', p4_1, p4_2, 1, 1994)
  ON CONFLICT DO NOTHING;

  -- Cha mẹ → con: type='biological_child', person_a=parent, person_b=child
  INSERT INTO relationships (type, person_a, person_b) VALUES
    -- Đời 1 → 2 (kỵ)
    ('biological_child', p1_1, p2_1), ('biological_child', p1_2, p2_1),
    -- Đời 2 → 3 (ông Hai + 2 người em)
    ('biological_child', p2_1, p3_1), ('biological_child', p2_2, p3_1),
    ('biological_child', p2_1, p3_3), ('biological_child', p2_2, p3_3),
    ('biological_child', p2_1, p3_4), ('biological_child', p2_2, p3_4),
    -- Đời 3 → 4 (cha + chú)
    ('biological_child', p3_1, p4_1), ('biological_child', p3_2, p4_1),
    ('biological_child', p3_1, p4_3), ('biological_child', p3_2, p4_3),
    -- Đời 4 → 5 (cha mẹ → con cả + con gái)
    ('biological_child', p4_1, p5_1), ('biological_child', p4_2, p5_1),
    ('biological_child', p4_1, p5_2), ('biological_child', p4_2, p5_2),
    -- chú → 2 cháu
    ('biological_child', p4_3, p5_3), ('biological_child', p4_3, p5_4),
    -- Đời 5 → 6 (con cả → 2 chắt)
    ('biological_child', p5_1, p6_1), ('biological_child', p5_1, p6_2),
    -- Đời 6 → 7 (chắt 1 → chít)
    ('biological_child', p6_1, p7_1)
  ON CONFLICT DO NOTHING;

  -- ============================================================
  -- 5. CUSTOM EVENTS — sinh nhật / giỗ
  -- Columns: person_id, name, content, event_date, location
  -- ============================================================
  INSERT INTO custom_events (person_id, name, content, event_date) VALUES
    (p1_1, 'Giỗ cụ kỵ',          'Giỗ thường niên cụ kỵ Nguyễn Cụ Kỵ',         '1975-11-28'),
    (p2_1, 'Giỗ kỵ',             'Giỗ kỵ Nguyễn Kỵ',                           '2005-09-10'),
    (p3_1, 'Sinh nhật ông Hai',  'Sinh nhật ông Hai',                          '1945-03-08'),
    (p4_1, 'Sinh nhật cha',      'Sinh nhật cha Nguyễn Văn Cha',               '1970-01-15'),
    (p5_1, 'Sinh nhật Con Cả',   'Sinh nhật anh Con Cả',                       '1995-08-20')
  ON CONFLICT DO NOTHING;

  -- ============================================================
  -- 6. FAMILY EVENT — giỗ họ
  -- ============================================================
  INSERT INTO family_events (id, branch_id, title, event_type, event_date, description, location) VALUES
    (v_event_id, v_branch_id, 'Giỗ họ Nguyễn', 'death_anniversary', '1975-11-28',
     'Giỗ thường niên họ Nguyễn - tưởng nhớ cụ kỵ', 'Đình làng Bắc Ninh')
  ON CONFLICT (id) DO NOTHING;

  -- ============================================================
  -- 7. GRAVE RECORD — mộ cụ kỵ
  -- ============================================================
  INSERT INTO grave_records (id, person_id, grave_type, cemetery_address, gps_lat, gps_lng, grave_status, epitaph) VALUES
    (v_grave_id, p1_1, 'Đá hoa cương', 'Nghĩa trang làng, xã ABC, huyện XXX, Bắc Ninh',
     21.0612, 106.0421, 'has_grave', 'Mộ cụ kỵ Nguyễn Cụ Kỵ - xây năm 1976, tường đá hoa cương')
  ON CONFLICT (id) DO NOTHING;

  -- ============================================================
  -- 8. TENANT SCOPE — every record belongs to the sample family
  -- (the app filters all tenant tables by family_id)
  -- ============================================================
  UPDATE branches SET family_id = v_family_id WHERE id = v_branch_id;
  UPDATE persons SET family_id = v_family_id WHERE branch_id = v_branch_id;
  UPDATE relationships SET family_id = v_family_id
    WHERE person_a IN (SELECT id FROM persons WHERE family_id = v_family_id);
  UPDATE family_events SET family_id = v_family_id WHERE id = v_event_id;
  UPDATE grave_records SET family_id = v_family_id WHERE id = v_grave_id;

END $$;
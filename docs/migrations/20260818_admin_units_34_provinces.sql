-- Update Vietnam administrative units to 34 provinces/cities (effective 1/7/2025)
-- Per QD 19/2025/QD-TTg + NQ 202/2025/QH15

-- 1. Replace provinces with the new 34
TRUNCATE TABLE provinces CASCADE;
INSERT INTO provinces (id, name, code) VALUES
  (1, 'Hà Nội', '01'),
  (4, 'Cao Bằng', '04'),
  (8, 'Tuyên Quang', '08'),
  (11, 'Điện Biên', '11'),
  (12, 'Lai Châu', '12'),
  (14, 'Sơn La', '14'),
  (15, 'Lào Cai', '15'),
  (19, 'Thái Nguyên', '19'),
  (20, 'Lạng Sơn', '20'),
  (22, 'Quảng Ninh', '22'),
  (24, 'Bắc Ninh', '24'),
  (25, 'Phú Thọ', '25'),
  (31, 'Hải Phòng', '31'),
  (33, 'Hưng Yên', '33'),
  (37, 'Ninh Bình', '37'),
  (38, 'Thanh Hóa', '38'),
  (40, 'Nghệ An', '40'),
  (42, 'Hà Tĩnh', '42'),
  (44, 'Quảng Trị', '44'),
  (46, 'Huế', '46'),
  (48, 'Đà Nẵng', '48'),
  (51, 'Quảng Ngãi', '51'),
  (52, 'Gia Lai', '52'),
  (56, 'Khánh Hòa', '56'),
  (66, 'Đắk Lắk', '66'),
  (68, 'Lâm Đồng', '68'),
  (75, 'Đồng Nai', '75'),
  (79, 'TP. Hồ Chí Minh', '79'),
  (80, 'Tây Ninh', '80'),
  (82, 'Đồng Tháp', '82'),
  (86, 'Vĩnh Long', '86'),
  (91, 'An Giang', '91'),
  (92, 'Cần Thơ', '92'),
  (96, 'Cà Mau', '96');

-- 2. Remap persons province references
UPDATE persons SET birth_province_id = 8 WHERE birth_province_id = 2;
UPDATE persons SET residence_province_id = 8 WHERE residence_province_id = 2;
UPDATE persons SET birth_province_id = 19 WHERE birth_province_id = 6;
UPDATE persons SET residence_province_id = 19 WHERE residence_province_id = 6;
UPDATE persons SET birth_province_id = 15 WHERE birth_province_id = 10;
UPDATE persons SET residence_province_id = 15 WHERE residence_province_id = 10;
UPDATE persons SET birth_province_id = 25 WHERE birth_province_id = 17;
UPDATE persons SET residence_province_id = 25 WHERE residence_province_id = 17;
UPDATE persons SET birth_province_id = 25 WHERE birth_province_id = 26;
UPDATE persons SET residence_province_id = 25 WHERE residence_province_id = 26;
UPDATE persons SET birth_province_id = 24 WHERE birth_province_id = 27;
UPDATE persons SET residence_province_id = 24 WHERE residence_province_id = 27;
UPDATE persons SET birth_province_id = 31 WHERE birth_province_id = 30;
UPDATE persons SET residence_province_id = 31 WHERE residence_province_id = 30;
UPDATE persons SET birth_province_id = 33 WHERE birth_province_id = 34;
UPDATE persons SET residence_province_id = 33 WHERE residence_province_id = 34;
UPDATE persons SET birth_province_id = 37 WHERE birth_province_id = 35;
UPDATE persons SET residence_province_id = 37 WHERE residence_province_id = 35;
UPDATE persons SET birth_province_id = 37 WHERE birth_province_id = 36;
UPDATE persons SET residence_province_id = 37 WHERE residence_province_id = 36;
UPDATE persons SET birth_province_id = 44 WHERE birth_province_id = 45;
UPDATE persons SET residence_province_id = 44 WHERE residence_province_id = 45;
UPDATE persons SET birth_province_id = 48 WHERE birth_province_id = 49;
UPDATE persons SET residence_province_id = 48 WHERE residence_province_id = 49;
UPDATE persons SET birth_province_id = 66 WHERE birth_province_id = 54;
UPDATE persons SET residence_province_id = 66 WHERE residence_province_id = 54;
UPDATE persons SET birth_province_id = 56 WHERE birth_province_id = 58;
UPDATE persons SET residence_province_id = 56 WHERE residence_province_id = 58;
UPDATE persons SET birth_province_id = 68 WHERE birth_province_id = 60;
UPDATE persons SET residence_province_id = 68 WHERE residence_province_id = 60;
UPDATE persons SET birth_province_id = 51 WHERE birth_province_id = 62;
UPDATE persons SET residence_province_id = 51 WHERE residence_province_id = 62;
UPDATE persons SET birth_province_id = 52 WHERE birth_province_id = 64;
UPDATE persons SET residence_province_id = 52 WHERE residence_province_id = 64;
UPDATE persons SET birth_province_id = 68 WHERE birth_province_id = 67;
UPDATE persons SET residence_province_id = 68 WHERE residence_province_id = 67;
UPDATE persons SET birth_province_id = 75 WHERE birth_province_id = 70;
UPDATE persons SET residence_province_id = 75 WHERE residence_province_id = 70;
UPDATE persons SET birth_province_id = 80 WHERE birth_province_id = 72;
UPDATE persons SET residence_province_id = 80 WHERE residence_province_id = 72;
UPDATE persons SET birth_province_id = 79 WHERE birth_province_id = 74;
UPDATE persons SET residence_province_id = 79 WHERE residence_province_id = 74;
UPDATE persons SET birth_province_id = 79 WHERE birth_province_id = 77;
UPDATE persons SET residence_province_id = 79 WHERE residence_province_id = 77;
UPDATE persons SET birth_province_id = 86 WHERE birth_province_id = 83;
UPDATE persons SET residence_province_id = 86 WHERE residence_province_id = 83;
UPDATE persons SET birth_province_id = 86 WHERE birth_province_id = 84;
UPDATE persons SET residence_province_id = 86 WHERE residence_province_id = 84;
UPDATE persons SET birth_province_id = 82 WHERE birth_province_id = 87;
UPDATE persons SET residence_province_id = 82 WHERE residence_province_id = 87;
UPDATE persons SET birth_province_id = 91 WHERE birth_province_id = 89;
UPDATE persons SET residence_province_id = 91 WHERE residence_province_id = 89;
UPDATE persons SET birth_province_id = 92 WHERE birth_province_id = 93;
UPDATE persons SET residence_province_id = 92 WHERE residence_province_id = 93;
UPDATE persons SET birth_province_id = 92 WHERE birth_province_id = 94;
UPDATE persons SET residence_province_id = 92 WHERE residence_province_id = 94;
UPDATE persons SET birth_province_id = 96 WHERE birth_province_id = 95;
UPDATE persons SET residence_province_id = 96 WHERE residence_province_id = 95;

-- 3. Insert updated communes (wards) for the merged provinces
INSERT INTO wards (province_id, name, code, type) VALUES
  (37, 'Hồng Phong', 'Hồng Phong', 'xa'),
  (37, 'Hồng Phong', 'Hồng Phong', 'xa'),
  (37, 'Hồng Phong', 'Hồng Phong', 'xa'),
  (37, 'Nghĩa Hưng', 'Nghĩa Hưng', 'xa'),
  (37, 'Nghĩa Hưng', 'Nghĩa Hưng', 'xa'),
  (37, 'Nghĩa Hưng', 'Nghĩa Hưng', 'xa'),
  (37, 'Nghĩa Sơn', 'Nghĩa Sơn', 'xa'),
  (37, 'Quy Nhất', 'Quy Nhất', 'xa'),
  (37, 'Quy Nhất', 'Quy Nhất', 'xa'),
  (37, 'Nghĩa Lam', 'Nghĩa Lam', 'xa'),
  (37, 'Nghĩa Lam', 'Nghĩa Lam', 'xa'),
  (37, 'Rạng Đông', 'Rạng Đông', 'xa'),
  (37, 'Rạng Đông', 'Rạng Đông', 'xa'),
  (37, 'Hải Hậu', 'Hải Hậu', 'xa'),
  (37, 'Hải Anh', 'Hải Anh', 'xa'),
  (37, 'Hải Xuân', 'Hải Xuân', 'xa'),
  (37, 'Giao Hưng', 'Giao Hưng', 'xa'),
  (37, 'Giao Ninh', 'Giao Ninh', 'xa'),
  (37, 'Nam Định', 'Nam Định', 'phuong'),
  (37, 'Đông A', 'Đông A', 'phuong'),
  (37, 'Vĩnh Trụ', 'Vĩnh Trụ', 'xa'),
  (37, 'Lý Nhân', 'Lý Nhân', 'xa'),
  (37, 'Nhân Hà', 'Nhân Hà', 'xa'),
  (37, 'Bình Giang', 'Bình Giang', 'xa'),
  (37, 'Thanh Liêm', 'Thanh Liêm', 'xa'),
  (37, 'Kim Bảng', 'Kim Bảng', 'phuong'),
  (37, 'Tam Chúc', 'Tam Chúc', 'phuong'),
  (37, 'Duy Tiên', 'Duy Tiên', 'phuong'),
  (37, 'Phủ Lý', 'Phủ Lý', 'phuong'),
  (37, 'Phù Vân', 'Phù Vân', 'phuong');
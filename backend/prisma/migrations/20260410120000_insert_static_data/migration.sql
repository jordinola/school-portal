-- Insert static lookup data and bootstrap rows
-- All statements are idempotent: ON CONFLICT DO NOTHING (or WHERE NOT EXISTS for tables without a natural unique key).
-- Safe to apply on databases that already ran `prisma db seed`.

-- -------------------------------------------------------
-- roles (5 rows)
-- -------------------------------------------------------
INSERT INTO roles (role_name, description)
VALUES
  ('Administrator', 'Full system access and management'),
  ('Teacher',       'Can manage classes, assignments, and grades'),
  ('Student',       'Can view classes, submit assignments, and view grades'),
  ('Parent',        'Can view child information and academic progress'),
  ('Staff',         'Administrative and support staff')
ON CONFLICT (role_name) DO NOTHING;

-- -------------------------------------------------------
-- school_levels (3 rows)
-- -------------------------------------------------------
INSERT INTO school_levels (type, name, description)
VALUES
  ('Initial',   'Initial Education',   'Kinder - ages 3 to 5'),
  ('Primary',   'Primary Education',   'Grades 1 to 6'),
  ('Secondary', 'Secondary Education', 'Grades 1 to 5')
ON CONFLICT (type) DO NOTHING;

-- -------------------------------------------------------
-- grade_levels (14 rows)
-- Resolved via subquery on school_levels.type so no hardcoded IDs are needed.
-- -------------------------------------------------------
INSERT INTO grade_levels (school_level_id, level_number, level_name)
SELECT sl.school_level_id, v.level_number, v.level_name
FROM (
  VALUES
    ('Initial'::"SchoolLevelType",    1, '3 Years'),
    ('Initial'::"SchoolLevelType",    2, '4 Years'),
    ('Initial'::"SchoolLevelType",    3, '5 Years'),
    ('Primary'::"SchoolLevelType",    1, '1st Grade'),
    ('Primary'::"SchoolLevelType",    2, '2nd Grade'),
    ('Primary'::"SchoolLevelType",    3, '3rd Grade'),
    ('Primary'::"SchoolLevelType",    4, '4th Grade'),
    ('Primary'::"SchoolLevelType",    5, '5th Grade'),
    ('Primary'::"SchoolLevelType",    6, '6th Grade'),
    ('Secondary'::"SchoolLevelType",  1, '1st Year'),
    ('Secondary'::"SchoolLevelType",  2, '2nd Year'),
    ('Secondary'::"SchoolLevelType",  3, '3rd Year'),
    ('Secondary'::"SchoolLevelType",  4, '4th Year'),
    ('Secondary'::"SchoolLevelType",  5, '5th Year')
) AS v(sl_type, level_number, level_name)
JOIN school_levels sl ON sl.type = v.sl_type
ON CONFLICT (school_level_id, level_number) DO NOTHING;

-- -------------------------------------------------------
-- academic_years (1 bootstrap row)
-- -------------------------------------------------------
INSERT INTO academic_years (year_name, start_date, end_date, is_current, status)
VALUES ('2024-2025', '2024-09-01', '2025-06-30', true, 'Active')
ON CONFLICT (year_name) DO NOTHING;

-- -------------------------------------------------------
-- terms (2 bootstrap rows)
-- Term has no natural unique constraint, so use WHERE NOT EXISTS.
-- -------------------------------------------------------
INSERT INTO terms (academic_year_id, term_name, start_date, end_date, is_current)
SELECT
  (SELECT academic_year_id FROM academic_years WHERE year_name = '2024-2025'),
  'Fall 2024',
  '2024-09-01',
  '2024-12-20',
  true
WHERE NOT EXISTS (
  SELECT 1
  FROM terms t
  JOIN academic_years ay ON t.academic_year_id = ay.academic_year_id
  WHERE ay.year_name = '2024-2025' AND t.term_name = 'Fall 2024'
);

INSERT INTO terms (academic_year_id, term_name, start_date, end_date, is_current)
SELECT
  (SELECT academic_year_id FROM academic_years WHERE year_name = '2024-2025'),
  'Spring 2025',
  '2025-01-15',
  '2025-06-30',
  false
WHERE NOT EXISTS (
  SELECT 1
  FROM terms t
  JOIN academic_years ay ON t.academic_year_id = ay.academic_year_id
  WHERE ay.year_name = '2024-2025' AND t.term_name = 'Spring 2025'
);

-- -------------------------------------------------------
-- departments (1 bootstrap row)
-- -------------------------------------------------------
INSERT INTO departments (department_name, description)
VALUES ('Mathematics', 'Mathematics Department')
ON CONFLICT (department_name) DO NOTHING;

-- department_school_levels: link Mathematics → Secondary
INSERT INTO department_school_levels (department_id, school_level_id)
SELECT d.department_id, sl.school_level_id
FROM departments d
JOIN school_levels sl ON sl.type = 'Secondary'
WHERE d.department_name = 'Mathematics'
ON CONFLICT (department_id, school_level_id) DO NOTHING;

-- -------------------------------------------------------
-- courses (1 bootstrap row)
-- -------------------------------------------------------
INSERT INTO courses (course_code, course_name, description, credits, is_mandatory, status, department_id, updated_at)
SELECT
  'MATH101',
  'Algebra I',
  'Introduction to Algebra',
  3,
  true,
  'Active',
  d.department_id,
  NOW()
FROM departments d
WHERE d.department_name = 'Mathematics'
ON CONFLICT (course_code) DO NOTHING;

-- course_school_levels: link MATH101 → Secondary
INSERT INTO course_school_levels (course_id, school_level_id)
SELECT c.course_id, sl.school_level_id
FROM courses c
JOIN school_levels sl ON sl.type = 'Secondary'
WHERE c.course_code = 'MATH101'
ON CONFLICT (course_id, school_level_id) DO NOTHING;

-- Migration 002: Extended student schema
-- Adds emergency_contacts table, student_health table,
-- nationality on users, createdBy/academicYearId on students,
-- and Inactive/Suspended values to the student_status enum.

-- 1. Add nationality to users
ALTER TABLE users ADD COLUMN IF NOT EXISTS nationality VARCHAR(50);

-- 2. Add createdBy and academicYearId to students
ALTER TABLE students
  ADD COLUMN IF NOT EXISTS created_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS academic_year_id INTEGER REFERENCES academic_years(academic_year_id) ON DELETE SET NULL;

-- 3. Extend student_status enum (additive only — cannot remove existing values)
ALTER TYPE student_status ADD VALUE IF NOT EXISTS 'Inactive';
ALTER TYPE student_status ADD VALUE IF NOT EXISTS 'Suspended';

-- 4. New table: emergency_contacts
CREATE TABLE IF NOT EXISTS emergency_contacts (
    contact_id   SERIAL PRIMARY KEY,
    student_id   INTEGER NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    full_name    VARCHAR(100) NOT NULL,
    relationship VARCHAR(50) NOT NULL,
    phone        VARCHAR(20) NOT NULL,
    email        VARCHAR(100),
    address      TEXT,
    is_primary   BOOLEAN DEFAULT FALSE,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_emergency_contacts_student ON emergency_contacts(student_id);

-- 5. New table: student_health
CREATE TABLE IF NOT EXISTS student_health (
    health_id              SERIAL PRIMARY KEY,
    student_id             INTEGER UNIQUE NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    blood_type             VARCHAR(5),
    allergies              TEXT,
    medical_conditions     TEXT,
    medications            JSONB,
    doctor_name            VARCHAR(100),
    doctor_phone           VARCHAR(20),
    insurance_provider     VARCHAR(100),
    insurance_policy_number VARCHAR(50),
    activity_restrictions  TEXT,
    updated_at             TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_student_health_student ON student_health(student_id);

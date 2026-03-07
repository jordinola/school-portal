-- School Portal Database Schema - PostgreSQL Version
-- PostgreSQL 14+ recommended for best features

-- Enable UUID extension (optional, if you want to use UUIDs instead of integers)
-- CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- CUSTOM TYPES (PostgreSQL ENUMs)
-- ============================================================================

-- User status type
CREATE TYPE user_status AS ENUM ('Active', 'Inactive', 'Suspended');

-- Gender type
CREATE TYPE gender_type AS ENUM ('Male', 'Female', 'Other');

-- Student status type
CREATE TYPE student_status AS ENUM ('Active', 'Graduated', 'Transferred', 'Dropped');

-- Teacher status type
CREATE TYPE teacher_status AS ENUM ('Active', 'On Leave', 'Resigned', 'Retired');

-- Employment type
CREATE TYPE employment_type AS ENUM ('Full-time', 'Part-time', 'Contract');

-- Enrollment status type
CREATE TYPE enrollment_status AS ENUM ('Enrolled', 'Dropped', 'Completed');

-- Assignment type
CREATE TYPE assignment_type AS ENUM ('Homework', 'Quiz', 'Exam', 'Project', 'Presentation', 'Other');

-- Attendance status type
CREATE TYPE attendance_status AS ENUM ('Present', 'Absent', 'Late', 'Excused');

-- Academic year status type
CREATE TYPE academic_year_status AS ENUM ('Active', 'Completed', 'Planned');

-- Course status type
CREATE TYPE course_status AS ENUM ('Active', 'Inactive');

-- Announcement target type
CREATE TYPE announcement_target AS ENUM ('All', 'Students', 'Teachers', 'Parents', 'Staff', 'Class');

-- Announcement priority type
CREATE TYPE announcement_priority AS ENUM ('Low', 'Medium', 'High', 'Urgent');

-- Notification type
CREATE TYPE notification_type AS ENUM (
    'Assignment', 'Grade', 'Attendance', 'Announcement', 
    'Message', 'Fee', 'Event', 'System'
);

-- Material type
CREATE TYPE material_type AS ENUM (
    'PDF', 'Document', 'Presentation', 'Spreadsheet', 
    'Video', 'Audio', 'Image', 'Link', 'Other'
);

-- Material status type
CREATE TYPE material_status AS ENUM ('Active', 'Archived', 'Deleted');

-- Storage provider type
CREATE TYPE storage_provider AS ENUM (
    'Google Drive', 'Dropbox', 'OneDrive', 'AWS S3', 
    'Azure Blob', 'Local', 'Other'
);

-- Relationship type
CREATE TYPE relationship_type AS ENUM ('Father', 'Mother', 'Guardian', 'Other');

-- Submission status type
CREATE TYPE submission_status AS ENUM ('Submitted', 'Graded', 'Late', 'Resubmitted', 'Pending');

-- ============================================================================
-- CORE TABLES
-- ============================================================================

-- 1. Users Table
CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    phone_number VARCHAR(20),
    date_of_birth DATE,
    gender gender_type,
    address TEXT,
    city VARCHAR(50),
    state VARCHAR(50),
    postal_code VARCHAR(10),
    country VARCHAR(50),
    profile_picture_url VARCHAR(255),
    status user_status DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to users table
CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Create indexes on users table
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_status ON users(status);

-- 2. Roles Table
CREATE TABLE roles (
    role_id SERIAL PRIMARY KEY,
    role_name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default roles
INSERT INTO roles (role_name, description) VALUES
    ('Administrator', 'Full system access and management'),
    ('Teacher', 'Can manage classes, assignments, and grades'),
    ('Student', 'Can view classes, submit assignments, and view grades'),
    ('Parent', 'Can view child information and academic progress'),
    ('Staff', 'Administrative and support staff');

-- 3. User_Roles Table (Many-to-Many)
CREATE TABLE user_roles (
    user_role_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    role_id INTEGER NOT NULL REFERENCES roles(role_id) ON DELETE CASCADE,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, role_id)
);

CREATE INDEX idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX idx_user_roles_role_id ON user_roles(role_id);

-- 4. Students Table
CREATE TABLE students (
    student_id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    student_number VARCHAR(20) UNIQUE NOT NULL,
    enrollment_date DATE NOT NULL,
    graduation_date DATE,
    current_grade_level VARCHAR(10),
    section VARCHAR(10),
    blood_group VARCHAR(5),
    emergency_contact_name VARCHAR(100),
    emergency_contact_phone VARCHAR(20),
    emergency_contact_relationship VARCHAR(50),
    medical_conditions TEXT,
    allergies TEXT,
    status student_status DEFAULT 'Active'
);

CREATE INDEX idx_students_user_id ON students(user_id);
CREATE INDEX idx_students_number ON students(student_number);
CREATE INDEX idx_students_status ON students(status);

-- 5. Teachers Table
CREATE TABLE teachers (
    teacher_id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    employee_number VARCHAR(20) UNIQUE NOT NULL,
    hire_date DATE NOT NULL,
    department VARCHAR(100),
    specialization VARCHAR(100),
    qualification VARCHAR(255),
    years_of_experience INTEGER,
    salary DECIMAL(10, 2),
    employment_type employment_type,
    status teacher_status DEFAULT 'Active'
);

CREATE INDEX idx_teachers_user_id ON teachers(user_id);
CREATE INDEX idx_teachers_employee_number ON teachers(employee_number);
CREATE INDEX idx_teachers_department ON teachers(department);

-- 6. Parents Table
CREATE TABLE parents (
    parent_id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    occupation VARCHAR(100),
    employer VARCHAR(100),
    work_phone VARCHAR(20)
);

CREATE INDEX idx_parents_user_id ON parents(user_id);

-- 7. Student_Parents Table
CREATE TABLE student_parents (
    student_parent_id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    parent_id INTEGER NOT NULL REFERENCES parents(parent_id) ON DELETE CASCADE,
    relationship relationship_type NOT NULL,
    is_primary_contact BOOLEAN DEFAULT FALSE
);

CREATE INDEX idx_student_parents_student_id ON student_parents(student_id);
CREATE INDEX idx_student_parents_parent_id ON student_parents(parent_id);

-- 8. Departments Table
CREATE TABLE departments (
    department_id SERIAL PRIMARY KEY,
    department_name VARCHAR(100) UNIQUE NOT NULL,
    department_head INTEGER REFERENCES teachers(teacher_id) ON DELETE SET NULL,
    description TEXT,
    budget DECIMAL(12, 2)
);

CREATE INDEX idx_departments_name ON departments(department_name);

-- 9. Courses Table
CREATE TABLE courses (
    course_id SERIAL PRIMARY KEY,
    course_code VARCHAR(20) UNIQUE NOT NULL,
    course_name VARCHAR(100) NOT NULL,
    description TEXT,
    credits INTEGER,
    grade_level VARCHAR(10),
    department VARCHAR(100),
    is_mandatory BOOLEAN DEFAULT FALSE,
    status course_status DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER update_courses_updated_at
    BEFORE UPDATE ON courses
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX idx_courses_code ON courses(course_code);
CREATE INDEX idx_courses_department ON courses(department);
CREATE INDEX idx_courses_status ON courses(status);

-- 10. Academic_Years Table
CREATE TABLE academic_years (
    academic_year_id SERIAL PRIMARY KEY,
    year_name VARCHAR(20) UNIQUE NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_current BOOLEAN DEFAULT FALSE,
    status academic_year_status DEFAULT 'Active'
);

CREATE INDEX idx_academic_years_current ON academic_years(is_current);

-- 11. Terms Table
CREATE TABLE terms (
    term_id SERIAL PRIMARY KEY,
    academic_year_id INTEGER NOT NULL REFERENCES academic_years(academic_year_id) ON DELETE CASCADE,
    term_name VARCHAR(50) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_current BOOLEAN DEFAULT FALSE
);

CREATE INDEX idx_terms_academic_year ON terms(academic_year_id);
CREATE INDEX idx_terms_current ON terms(is_current);

-- 12. Classes Table
CREATE TABLE classes (
    class_id SERIAL PRIMARY KEY,
    course_id INTEGER NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE,
    term_id INTEGER NOT NULL REFERENCES terms(term_id) ON DELETE CASCADE,
    teacher_id INTEGER NOT NULL REFERENCES teachers(teacher_id) ON DELETE CASCADE,
    class_name VARCHAR(100) NOT NULL,
    section VARCHAR(10),
    room_number VARCHAR(20),
    schedule_days VARCHAR(50), -- e.g., "Mon,Wed,Fri" or store as ARRAY if preferred
    start_time TIME,
    end_time TIME,
    max_capacity INTEGER,
    current_enrollment INTEGER DEFAULT 0
);

CREATE INDEX idx_classes_course_id ON classes(course_id);
CREATE INDEX idx_classes_term_id ON classes(term_id);
CREATE INDEX idx_classes_teacher_id ON classes(teacher_id);

-- 13. Enrollments Table
CREATE TABLE enrollments (
    enrollment_id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    class_id INTEGER NOT NULL REFERENCES classes(class_id) ON DELETE CASCADE,
    enrollment_date DATE NOT NULL,
    status enrollment_status DEFAULT 'Enrolled',
    final_grade VARCHAR(5),
    final_percentage DECIMAL(5, 2),
    UNIQUE(student_id, class_id)
);

CREATE INDEX idx_enrollments_student_id ON enrollments(student_id);
CREATE INDEX idx_enrollments_class_id ON enrollments(class_id);
CREATE INDEX idx_enrollments_status ON enrollments(status);

-- 14. Assignments Table
CREATE TABLE assignments (
    assignment_id SERIAL PRIMARY KEY,
    class_id INTEGER NOT NULL REFERENCES classes(class_id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    assignment_type assignment_type,
    total_points DECIMAL(6, 2) NOT NULL,
    weight_percentage DECIMAL(5, 2), -- Weight in final grade calculation
    due_date TIMESTAMP,
    assigned_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_assignments_class_id ON assignments(class_id);
CREATE INDEX idx_assignments_due_date ON assignments(due_date);

-- 15. Grades Table
CREATE TABLE grades (
    grade_id SERIAL PRIMARY KEY,
    enrollment_id INTEGER NOT NULL REFERENCES enrollments(enrollment_id) ON DELETE CASCADE,
    assignment_id INTEGER NOT NULL REFERENCES assignments(assignment_id) ON DELETE CASCADE,
    points_earned DECIMAL(6, 2),
    submission_date TIMESTAMP,
    graded_date TIMESTAMP,
    feedback TEXT,
    graded_by INTEGER REFERENCES teachers(teacher_id) ON DELETE SET NULL
);

CREATE INDEX idx_grades_enrollment_id ON grades(enrollment_id);
CREATE INDEX idx_grades_assignment_id ON grades(assignment_id);

-- 16. Attendance Table
CREATE TABLE attendance (
    attendance_id SERIAL PRIMARY KEY,
    enrollment_id INTEGER NOT NULL REFERENCES enrollments(enrollment_id) ON DELETE CASCADE,
    class_id INTEGER NOT NULL REFERENCES classes(class_id) ON DELETE CASCADE,
    attendance_date DATE NOT NULL,
    status attendance_status NOT NULL,
    check_in_time TIME,
    notes TEXT,
    marked_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    marked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(enrollment_id, class_id, attendance_date)
);

CREATE INDEX idx_attendance_enrollment_id ON attendance(enrollment_id);
CREATE INDEX idx_attendance_class_id ON attendance(class_id);
CREATE INDEX idx_attendance_date ON attendance(attendance_date);

-- 17. Announcements Table
CREATE TABLE announcements (
    announcement_id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    author_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    target_audience announcement_target DEFAULT 'All',
    target_class_id INTEGER REFERENCES classes(class_id) ON DELETE CASCADE,
    priority announcement_priority DEFAULT 'Medium',
    is_published BOOLEAN DEFAULT FALSE,
    publish_date TIMESTAMP,
    expiry_date TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER update_announcements_updated_at
    BEFORE UPDATE ON announcements
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX idx_announcements_author ON announcements(author_id);
CREATE INDEX idx_announcements_target ON announcements(target_audience);
CREATE INDEX idx_announcements_published ON announcements(is_published);

-- 18. Messages Table
CREATE TABLE messages (
    message_id SERIAL PRIMARY KEY,
    sender_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    recipient_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    subject VARCHAR(200),
    content TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    parent_message_id INTEGER REFERENCES messages(message_id) ON DELETE CASCADE,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_messages_sender ON messages(sender_id);
CREATE INDEX idx_messages_recipient ON messages(recipient_id);
CREATE INDEX idx_messages_read ON messages(is_read);

-- 19. Notifications Table
CREATE TABLE notifications (
    notification_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    notification_type notification_type NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    link VARCHAR(255),
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(is_read);
CREATE INDEX idx_notifications_created ON notifications(created_at);

-- 20. Events/Calendar Table
CREATE TABLE events (
    event_id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    event_type VARCHAR(50),
    start_date TIMESTAMP NOT NULL,
    end_date TIMESTAMP NOT NULL,
    location VARCHAR(200),
    created_by INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    is_all_day BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_events_start_date ON events(start_date);
CREATE INDEX idx_events_created_by ON events(created_by);

-- ============================================================================
-- COURSE MATERIALS & FILE MANAGEMENT TABLES
-- ============================================================================

-- 21. Course Materials Table
CREATE TABLE course_materials (
    material_id SERIAL PRIMARY KEY,
    class_id INTEGER REFERENCES classes(class_id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    material_type material_type NOT NULL,
    file_url VARCHAR(500) NOT NULL,
    file_size_mb DECIMAL(10, 2),
    storage_provider storage_provider DEFAULT 'Other',
    thumbnail_url VARCHAR(500),
    upload_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    uploaded_by INTEGER NOT NULL REFERENCES users(user_id) ON DELETE SET NULL,
    status material_status DEFAULT 'Active'
);

CREATE INDEX idx_materials_class ON course_materials(class_id);
CREATE INDEX idx_materials_type ON course_materials(material_type);
CREATE INDEX idx_materials_uploaded_by ON course_materials(uploaded_by);

-- 22. Assignment Materials Table (Link materials to assignments)
CREATE TABLE assignment_materials (
    assignment_material_id SERIAL PRIMARY KEY,
    assignment_id INTEGER NOT NULL REFERENCES assignments(assignment_id) ON DELETE CASCADE,
    material_id INTEGER NOT NULL REFERENCES course_materials(material_id) ON DELETE CASCADE,
    is_required BOOLEAN DEFAULT TRUE,
    linked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(assignment_id, material_id)
);

CREATE INDEX idx_assignment_materials_assignment ON assignment_materials(assignment_id);
CREATE INDEX idx_assignment_materials_material ON assignment_materials(material_id);

-- 23. Student Submissions Table
CREATE TABLE student_submissions (
    submission_id SERIAL PRIMARY KEY,
    enrollment_id INTEGER NOT NULL REFERENCES enrollments(enrollment_id) ON DELETE CASCADE,
    assignment_id INTEGER NOT NULL REFERENCES assignments(assignment_id) ON DELETE CASCADE,
    submission_url VARCHAR(500) NOT NULL,
    file_type VARCHAR(50),
    file_size_mb DECIMAL(10, 2),
    storage_provider storage_provider DEFAULT 'Other',
    submitted_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_late BOOLEAN DEFAULT FALSE,
    version INTEGER DEFAULT 1,
    submission_status submission_status DEFAULT 'Submitted'
);

CREATE INDEX idx_submissions_enrollment ON student_submissions(enrollment_id);
CREATE INDEX idx_submissions_assignment ON student_submissions(assignment_id);
CREATE INDEX idx_submissions_date ON student_submissions(submitted_date);

-- 24. Resource Categories Table
CREATE TABLE resource_categories (
    category_id SERIAL PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL,
    parent_category_id INTEGER REFERENCES resource_categories(category_id) ON DELETE CASCADE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_categories_parent ON resource_categories(parent_category_id);

-- 25. Material Categories Table (Many-to-Many)
CREATE TABLE material_categories (
    material_category_id SERIAL PRIMARY KEY,
    material_id INTEGER NOT NULL REFERENCES course_materials(material_id) ON DELETE CASCADE,
    category_id INTEGER NOT NULL REFERENCES resource_categories(category_id) ON DELETE CASCADE,
    UNIQUE(material_id, category_id)
);

CREATE INDEX idx_material_categories_material ON material_categories(material_id);
CREATE INDEX idx_material_categories_category ON material_categories(category_id);

-- 26. Material Permissions Table
CREATE TABLE material_permissions (
    permission_id SERIAL PRIMARY KEY,
    material_id INTEGER NOT NULL REFERENCES course_materials(material_id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(user_id) ON DELETE CASCADE,
    role_id INTEGER REFERENCES roles(role_id) ON DELETE CASCADE,
    can_view BOOLEAN DEFAULT TRUE,
    can_download BOOLEAN DEFAULT TRUE,
    can_edit BOOLEAN DEFAULT FALSE,
    granted_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expiry_date TIMESTAMP,
    CHECK (user_id IS NOT NULL OR role_id IS NOT NULL)
);

CREATE INDEX idx_material_permissions_material ON material_permissions(material_id);
CREATE INDEX idx_material_permissions_user ON material_permissions(user_id);

-- 27. Material Access Log Table
CREATE TABLE material_access_log (
    access_log_id SERIAL PRIMARY KEY,
    material_id INTEGER NOT NULL REFERENCES course_materials(material_id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    access_type VARCHAR(20) NOT NULL, -- 'View', 'Download', 'Edit'
    access_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(45),
    user_agent TEXT
);

CREATE INDEX idx_access_log_material ON material_access_log(material_id);
CREATE INDEX idx_access_log_user ON material_access_log(user_id);
CREATE INDEX idx_access_log_date ON material_access_log(access_date);

-- ============================================================================
-- ADDITIONAL TABLES (Optional but useful)
-- ============================================================================

-- 28. Library Books (Optional)
CREATE TABLE library_books (
    book_id SERIAL PRIMARY KEY,
    isbn VARCHAR(20) UNIQUE,
    title VARCHAR(200) NOT NULL,
    author VARCHAR(200),
    publisher VARCHAR(100),
    publication_year INTEGER,
    category VARCHAR(100),
    total_copies INTEGER DEFAULT 1,
    available_copies INTEGER DEFAULT 1,
    shelf_location VARCHAR(50)
);

-- 29. Book Issues (Optional)
CREATE TABLE book_issues (
    issue_id SERIAL PRIMARY KEY,
    book_id INTEGER NOT NULL REFERENCES library_books(book_id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,
    return_date DATE,
    fine_amount DECIMAL(8, 2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'Issued' -- 'Issued', 'Returned', 'Overdue'
);

-- 30. Fees Table (Optional)
CREATE TABLE fees (
    fee_id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    fee_type VARCHAR(100) NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    due_date DATE NOT NULL,
    paid_date DATE,
    payment_method VARCHAR(50),
    transaction_id VARCHAR(100),
    status VARCHAR(20) DEFAULT 'Pending' -- 'Pending', 'Paid', 'Overdue', 'Waived'
);

CREATE INDEX idx_fees_student ON fees(student_id);
CREATE INDEX idx_fees_status ON fees(status);

-- 31. Timetable Table (Optional)
CREATE TABLE timetable (
    timetable_id SERIAL PRIMARY KEY,
    class_id INTEGER NOT NULL REFERENCES classes(class_id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday, 6=Saturday
    period_number INTEGER NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    room_number VARCHAR(20)
);

CREATE INDEX idx_timetable_class ON timetable(class_id);

-- ============================================================================
-- USEFUL VIEWS
-- ============================================================================

-- View: Student Full Information
CREATE VIEW student_full_info AS
SELECT 
    s.student_id,
    s.student_number,
    u.user_id,
    u.username,
    u.email,
    CONCAT(u.first_name, ' ', u.last_name) AS full_name,
    u.phone_number,
    u.date_of_birth,
    u.gender,
    s.current_grade_level,
    s.section,
    s.status AS student_status,
    s.enrollment_date,
    s.graduation_date
FROM students s
JOIN users u ON s.user_id = u.user_id;

-- View: Teacher Full Information
CREATE VIEW teacher_full_info AS
SELECT 
    t.teacher_id,
    t.employee_number,
    u.user_id,
    u.username,
    u.email,
    CONCAT(u.first_name, ' ', u.last_name) AS full_name,
    t.department,
    t.specialization,
    t.employment_type,
    t.status AS teacher_status,
    t.hire_date
FROM teachers t
JOIN users u ON t.user_id = u.user_id;

-- View: Class Enrollment Details
CREATE VIEW class_enrollment_details AS
SELECT 
    c.class_id,
    c.class_name,
    c.section,
    co.course_code,
    co.course_name,
    t.term_name,
    ay.year_name,
    CONCAT(u.first_name, ' ', u.last_name) AS teacher_name,
    c.max_capacity,
    c.current_enrollment,
    c.room_number,
    c.schedule_days,
    c.start_time,
    c.end_time
FROM classes c
JOIN courses co ON c.course_id = co.course_id
JOIN terms t ON c.term_id = t.term_id
JOIN academic_years ay ON t.academic_year_id = ay.academic_year_id
JOIN teachers te ON c.teacher_id = te.teacher_id
JOIN users u ON te.user_id = u.user_id;

-- View: Student Grade Report
CREATE VIEW student_grade_report AS
SELECT 
    s.student_id,
    CONCAT(u.first_name, ' ', u.last_name) AS student_name,
    c.class_name,
    co.course_name,
    a.title AS assignment_title,
    a.assignment_type,
    a.total_points,
    g.points_earned,
    ROUND((g.points_earned / a.total_points * 100), 2) AS percentage,
    g.graded_date,
    g.feedback
FROM grades g
JOIN enrollments e ON g.enrollment_id = e.enrollment_id
JOIN students s ON e.student_id = s.student_id
JOIN users u ON s.user_id = u.user_id
JOIN assignments a ON g.assignment_id = a.assignment_id
JOIN classes c ON a.class_id = c.class_id
JOIN courses co ON c.course_id = co.course_id;

-- ============================================================================
-- STORED PROCEDURES / FUNCTIONS
-- ============================================================================

-- Function: Calculate Student Attendance Percentage
CREATE OR REPLACE FUNCTION calculate_attendance_percentage(
    p_student_id INTEGER,
    p_class_id INTEGER DEFAULT NULL,
    p_start_date DATE DEFAULT NULL,
    p_end_date DATE DEFAULT NULL
)
RETURNS DECIMAL(5,2) AS $$
DECLARE
    total_days INTEGER;
    present_days INTEGER;
    attendance_percentage DECIMAL(5,2);
BEGIN
    -- Count total attendance records
    SELECT COUNT(*) INTO total_days
    FROM attendance a
    JOIN enrollments e ON a.enrollment_id = e.enrollment_id
    WHERE e.student_id = p_student_id
        AND (p_class_id IS NULL OR a.class_id = p_class_id)
        AND (p_start_date IS NULL OR a.attendance_date >= p_start_date)
        AND (p_end_date IS NULL OR a.attendance_date <= p_end_date);
    
    -- Count present days (including late)
    SELECT COUNT(*) INTO present_days
    FROM attendance a
    JOIN enrollments e ON a.enrollment_id = e.enrollment_id
    WHERE e.student_id = p_student_id
        AND a.status IN ('Present', 'Late')
        AND (p_class_id IS NULL OR a.class_id = p_class_id)
        AND (p_start_date IS NULL OR a.attendance_date >= p_start_date)
        AND (p_end_date IS NULL OR a.attendance_date <= p_end_date);
    
    -- Calculate percentage
    IF total_days = 0 THEN
        RETURN 0;
    ELSE
        attendance_percentage := ROUND((present_days::DECIMAL / total_days * 100), 2);
        RETURN attendance_percentage;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Function: Calculate Final Grade for Enrollment
CREATE OR REPLACE FUNCTION calculate_final_grade(p_enrollment_id INTEGER)
RETURNS TABLE(final_percentage DECIMAL(5,2), letter_grade VARCHAR(5)) AS $$
DECLARE
    total_weighted_points DECIMAL(10,2) := 0;
    total_weight DECIMAL(10,2) := 0;
    calculated_percentage DECIMAL(5,2);
    calculated_grade VARCHAR(5);
BEGIN
    -- Calculate weighted average
    SELECT 
        COALESCE(SUM((g.points_earned / a.total_points * 100) * COALESCE(a.weight_percentage, 0)), 0),
        COALESCE(SUM(COALESCE(a.weight_percentage, 0)), 0)
    INTO total_weighted_points, total_weight
    FROM grades g
    JOIN assignments a ON g.assignment_id = a.assignment_id
    WHERE g.enrollment_id = p_enrollment_id;
    
    -- Calculate final percentage
    IF total_weight = 0 THEN
        calculated_percentage := 0;
    ELSE
        calculated_percentage := ROUND(total_weighted_points / total_weight, 2);
    END IF;
    
    -- Determine letter grade
    IF calculated_percentage >= 90 THEN
        calculated_grade := 'A';
    ELSIF calculated_percentage >= 80 THEN
        calculated_grade := 'B';
    ELSIF calculated_percentage >= 70 THEN
        calculated_grade := 'C';
    ELSIF calculated_percentage >= 60 THEN
        calculated_grade := 'D';
    ELSE
        calculated_grade := 'F';
    END IF;
    
    RETURN QUERY SELECT calculated_percentage, calculated_grade;
END;
$$ LANGUAGE plpgsql;

-- Procedure: Enroll Student in Class
CREATE OR REPLACE PROCEDURE enroll_student(
    p_student_id INTEGER,
    p_class_id INTEGER
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_max_capacity INTEGER;
    v_current_enrollment INTEGER;
BEGIN
    -- Get class capacity information
    SELECT max_capacity, current_enrollment 
    INTO v_max_capacity, v_current_enrollment
    FROM classes 
    WHERE class_id = p_class_id;
    
    -- Check if class is full
    IF v_current_enrollment >= v_max_capacity THEN
        RAISE EXCEPTION 'Class is full. Cannot enroll student.';
    END IF;
    
    -- Enroll student
    INSERT INTO enrollments (student_id, class_id, enrollment_date, status)
    VALUES (p_student_id, p_class_id, CURRENT_DATE, 'Enrolled');
    
    -- Update class enrollment count
    UPDATE classes 
    SET current_enrollment = current_enrollment + 1
    WHERE class_id = p_class_id;
    
    RAISE NOTICE 'Student % successfully enrolled in class %', p_student_id, p_class_id;
END;
$$;

-- ============================================================================
-- SAMPLE DATA (Optional - for testing)
-- ============================================================================

-- Sample Academic Year
INSERT INTO academic_years (year_name, start_date, end_date, is_current, status)
VALUES ('2024-2025', '2024-09-01', '2025-06-30', TRUE, 'Active');

-- Sample Terms
INSERT INTO terms (academic_year_id, term_name, start_date, end_date, is_current)
VALUES 
    (1, 'Fall 2024', '2024-09-01', '2024-12-20', TRUE),
    (1, 'Spring 2025', '2025-01-15', '2025-06-30', FALSE);

-- Sample Department
INSERT INTO departments (department_name, description)
VALUES ('Mathematics', 'Mathematics Department');

-- Sample Course
INSERT INTO courses (course_code, course_name, description, credits, grade_level, department, is_mandatory, status)
VALUES ('MATH101', 'Algebra I', 'Introduction to Algebra', 3, '9', 'Mathematics', TRUE, 'Active');

-- ============================================================================
-- PERFORMANCE OPTIMIZATIONS
-- ============================================================================

-- Create composite indexes for frequently queried combinations
CREATE INDEX idx_enrollment_student_status ON enrollments(student_id, status);
CREATE INDEX idx_grades_enrollment_assignment ON grades(enrollment_id, assignment_id);
CREATE INDEX idx_attendance_date_status ON attendance(attendance_date, status);

-- Enable row-level security (if needed)
-- ALTER TABLE students ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY student_isolation_policy ON students
--     USING (user_id = current_user_id());

-- ============================================================================
-- MAINTENANCE QUERIES
-- ============================================================================

-- Vacuum analyze for performance
-- VACUUM ANALYZE;

-- Reindex all tables
-- REINDEX DATABASE school_portal;

COMMENT ON DATABASE school_portal IS 'Complete school management portal database';

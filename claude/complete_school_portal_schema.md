# School Portal Database Schema

## Overview
This database schema is designed to manage all aspects of a school portal, including students, teachers, courses, grades, attendance, and administrative information.

## Core Tables

### 1. Users
Base table for all system users (students, teachers, administrators, parents)

```sql
CREATE TABLE users (
    user_id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    phone_number VARCHAR(20),
    date_of_birth DATE,
    gender ENUM('Male', 'Female', 'Other'),
    address TEXT,
    city VARCHAR(50),
    state VARCHAR(50),
    postal_code VARCHAR(10),
    country VARCHAR(50),
    profile_picture_url VARCHAR(255),
    status ENUM('Active', 'Inactive', 'Suspended') DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### 2. Roles
Define different user roles in the system

```sql
CREATE TABLE roles (
    role_id INT PRIMARY KEY AUTO_INCREMENT,
    role_name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Example roles: Administrator, Teacher, Student, Parent, Staff
```

### 3. User_Roles
Many-to-many relationship between users and roles

```sql
CREATE TABLE user_roles (
    user_role_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    role_id INT NOT NULL,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (role_id) REFERENCES roles(role_id) ON DELETE CASCADE,
    UNIQUE KEY (user_id, role_id)
);
```

### 4. Students
Extended information specific to students

```sql
CREATE TABLE students (
    student_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT UNIQUE NOT NULL,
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
    status ENUM('Active', 'Graduated', 'Transferred', 'Dropped') DEFAULT 'Active',
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);
```

### 5. Teachers
Extended information specific to teachers

```sql
CREATE TABLE teachers (
    teacher_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT UNIQUE NOT NULL,
    employee_number VARCHAR(20) UNIQUE NOT NULL,
    hire_date DATE NOT NULL,
    department VARCHAR(100),
    specialization VARCHAR(100),
    qualification VARCHAR(255),
    years_of_experience INT,
    salary DECIMAL(10, 2),
    employment_type ENUM('Full-time', 'Part-time', 'Contract'),
    status ENUM('Active', 'On Leave', 'Resigned', 'Retired') DEFAULT 'Active',
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);
```

### 6. Parents/Guardians
Information about student parents or guardians

```sql
CREATE TABLE parents (
    parent_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT UNIQUE NOT NULL,
    occupation VARCHAR(100),
    employer VARCHAR(100),
    work_phone VARCHAR(20),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);
```

### 7. Student_Parents
Relationship between students and their parents/guardians

```sql
CREATE TABLE student_parents (
    student_parent_id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT NOT NULL,
    parent_id INT NOT NULL,
    relationship ENUM('Father', 'Mother', 'Guardian', 'Other') NOT NULL,
    is_primary_contact BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
    FOREIGN KEY (parent_id) REFERENCES parents(parent_id) ON DELETE CASCADE
);
```

### 8. Courses
All courses offered by the school

```sql
CREATE TABLE courses (
    course_id INT PRIMARY KEY AUTO_INCREMENT,
    course_code VARCHAR(20) UNIQUE NOT NULL,
    course_name VARCHAR(100) NOT NULL,
    description TEXT,
    credits INT,
    grade_level VARCHAR(10),
    department VARCHAR(100),
    is_mandatory BOOLEAN DEFAULT FALSE,
    status ENUM('Active', 'Inactive') DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### 9. Academic_Years
School academic years

```sql
CREATE TABLE academic_years (
    academic_year_id INT PRIMARY KEY AUTO_INCREMENT,
    year_name VARCHAR(20) UNIQUE NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_current BOOLEAN DEFAULT FALSE,
    status ENUM('Active', 'Completed', 'Planned') DEFAULT 'Active'
);
```

### 10. Terms/Semesters
Academic terms within a year

```sql
CREATE TABLE terms (
    term_id INT PRIMARY KEY AUTO_INCREMENT,
    academic_year_id INT NOT NULL,
    term_name VARCHAR(50) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_current BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (academic_year_id) REFERENCES academic_years(academic_year_id) ON DELETE CASCADE
);
```

### 11. Classes
Specific class sections for courses

```sql
CREATE TABLE classes (
    class_id INT PRIMARY KEY AUTO_INCREMENT,
    course_id INT NOT NULL,
    term_id INT NOT NULL,
    teacher_id INT NOT NULL,
    class_name VARCHAR(100) NOT NULL,
    section VARCHAR(10),
    room_number VARCHAR(20),
    schedule_days VARCHAR(50), -- e.g., "Mon,Wed,Fri"
    start_time TIME,
    end_time TIME,
    max_capacity INT,
    current_enrollment INT DEFAULT 0,
    FOREIGN KEY (course_id) REFERENCES courses(course_id) ON DELETE CASCADE,
    FOREIGN KEY (term_id) REFERENCES terms(term_id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES teachers(teacher_id) ON DELETE CASCADE
);
```

### 12. Enrollments
Student enrollments in classes

```sql
CREATE TABLE enrollments (
    enrollment_id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT NOT NULL,
    class_id INT NOT NULL,
    enrollment_date DATE NOT NULL,
    status ENUM('Enrolled', 'Dropped', 'Completed') DEFAULT 'Enrolled',
    final_grade VARCHAR(5),
    final_percentage DECIMAL(5, 2),
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
    UNIQUE KEY (student_id, class_id)
);
```

### 13. Assignments
Assignments and assessments for classes

```sql
CREATE TABLE assignments (
    assignment_id INT PRIMARY KEY AUTO_INCREMENT,
    class_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    assignment_type ENUM('Homework', 'Quiz', 'Exam', 'Project', 'Presentation', 'Other'),
    total_points DECIMAL(6, 2) NOT NULL,
    weight_percentage DECIMAL(5, 2), -- Weight in final grade calculation
    due_date DATETIME,
    assigned_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE
);
```

### 14. Grades
Student grades for assignments

```sql
CREATE TABLE grades (
    grade_id INT PRIMARY KEY AUTO_INCREMENT,
    enrollment_id INT NOT NULL,
    assignment_id INT NOT NULL,
    points_earned DECIMAL(6, 2),
    submission_date DATETIME,
    graded_date DATETIME,
    feedback TEXT,
    graded_by INT, -- teacher_id
    FOREIGN KEY (enrollment_id) REFERENCES enrollments(enrollment_id) ON DELETE CASCADE,
    FOREIGN KEY (assignment_id) REFERENCES assignments(assignment_id) ON DELETE CASCADE,
    FOREIGN KEY (graded_by) REFERENCES teachers(teacher_id) ON DELETE SET NULL
);
```

### 15. Attendance
Daily attendance tracking

```sql
CREATE TABLE attendance (
    attendance_id INT PRIMARY KEY AUTO_INCREMENT,
    enrollment_id INT NOT NULL,
    class_id INT NOT NULL,
    attendance_date DATE NOT NULL,
    status ENUM('Present', 'Absent', 'Late', 'Excused') NOT NULL,
    check_in_time TIME,
    notes TEXT,
    marked_by INT, -- teacher_id or admin
    marked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (enrollment_id) REFERENCES enrollments(enrollment_id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
    FOREIGN KEY (marked_by) REFERENCES users(user_id) ON DELETE SET NULL,
    UNIQUE KEY (enrollment_id, class_id, attendance_date)
);
```

### 16. Departments
School departments

```sql
CREATE TABLE departments (
    department_id INT PRIMARY KEY AUTO_INCREMENT,
    department_name VARCHAR(100) UNIQUE NOT NULL,
    department_head INT, -- teacher_id
    description TEXT,
    budget DECIMAL(12, 2),
    FOREIGN KEY (department_head) REFERENCES teachers(teacher_id) ON DELETE SET NULL
);
```

### 17. Announcements
School-wide or class-specific announcements

```sql
CREATE TABLE announcements (
    announcement_id INT PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    author_id INT NOT NULL,
    target_audience ENUM('All', 'Students', 'Teachers', 'Parents', 'Staff'),
    class_id INT, -- NULL for school-wide announcements
    priority ENUM('Low', 'Medium', 'High', 'Urgent') DEFAULT 'Medium',
    publish_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    expiry_date DATETIME,
    is_published BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (author_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE
);
```

### 18. Events
School events and calendar

```sql
CREATE TABLE events (
    event_id INT PRIMARY KEY AUTO_INCREMENT,
    event_name VARCHAR(200) NOT NULL,
    description TEXT,
    event_type ENUM('Academic', 'Sports', 'Cultural', 'Holiday', 'Meeting', 'Other'),
    location VARCHAR(200),
    start_datetime DATETIME NOT NULL,
    end_datetime DATETIME NOT NULL,
    organizer_id INT,
    is_all_day BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizer_id) REFERENCES users(user_id) ON DELETE SET NULL
);
```

### 19. Library_Books
Library management

```sql
CREATE TABLE library_books (
    book_id INT PRIMARY KEY AUTO_INCREMENT,
    isbn VARCHAR(20) UNIQUE,
    title VARCHAR(200) NOT NULL,
    author VARCHAR(200),
    publisher VARCHAR(100),
    publication_year INT,
    category VARCHAR(50),
    total_copies INT DEFAULT 1,
    available_copies INT DEFAULT 1,
    shelf_location VARCHAR(50),
    status ENUM('Available', 'Reserved', 'Maintenance') DEFAULT 'Available'
);
```

### 20. Book_Loans
Track book borrowing

```sql
CREATE TABLE book_loans (
    loan_id INT PRIMARY KEY AUTO_INCREMENT,
    book_id INT NOT NULL,
    borrower_id INT NOT NULL, -- user_id
    loan_date DATE NOT NULL,
    due_date DATE NOT NULL,
    return_date DATE,
    status ENUM('Active', 'Returned', 'Overdue', 'Lost') DEFAULT 'Active',
    fine_amount DECIMAL(8, 2) DEFAULT 0.00,
    FOREIGN KEY (book_id) REFERENCES library_books(book_id) ON DELETE CASCADE,
    FOREIGN KEY (borrower_id) REFERENCES users(user_id) ON DELETE CASCADE
);
```

### 21. Fees
Different types of fees

```sql
CREATE TABLE fees (
    fee_id INT PRIMARY KEY AUTO_INCREMENT,
    fee_name VARCHAR(100) NOT NULL,
    fee_type ENUM('Tuition', 'Laboratory', 'Library', 'Sports', 'Transportation', 'Other'),
    amount DECIMAL(10, 2) NOT NULL,
    grade_level VARCHAR(10),
    academic_year_id INT,
    is_mandatory BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (academic_year_id) REFERENCES academic_years(academic_year_id) ON DELETE CASCADE
);
```

### 22. Student_Fees
Fee assignments to students

```sql
CREATE TABLE student_fees (
    student_fee_id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT NOT NULL,
    fee_id INT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    due_date DATE NOT NULL,
    payment_status ENUM('Pending', 'Partial', 'Paid', 'Waived', 'Overdue') DEFAULT 'Pending',
    amount_paid DECIMAL(10, 2) DEFAULT 0.00,
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
    FOREIGN KEY (fee_id) REFERENCES fees(fee_id) ON DELETE CASCADE
);
```

### 23. Payments
Payment transactions

```sql
CREATE TABLE payments (
    payment_id INT PRIMARY KEY AUTO_INCREMENT,
    student_fee_id INT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    payment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    payment_method ENUM('Cash', 'Check', 'Credit Card', 'Debit Card', 'Online', 'Bank Transfer'),
    transaction_reference VARCHAR(100),
    received_by INT, -- user_id of staff member
    receipt_number VARCHAR(50) UNIQUE,
    notes TEXT,
    FOREIGN KEY (student_fee_id) REFERENCES student_fees(student_fee_id) ON DELETE CASCADE,
    FOREIGN KEY (received_by) REFERENCES users(user_id) ON DELETE SET NULL
);
```

### 24. Course_Materials
Store links and metadata for course materials (PDFs, presentations, videos, documents)

```sql
CREATE TABLE course_materials (
    material_id INT PRIMARY KEY AUTO_INCREMENT,
    class_id INT, -- NULL if it's general course material
    course_id INT, -- NULL if it's class-specific
    title VARCHAR(200) NOT NULL,
    description TEXT,
    material_type ENUM('PDF', 'Presentation', 'Video', 'Document', 'Spreadsheet', 'Image', 'Audio', 'Link', 'Other') NOT NULL,
    file_url VARCHAR(500) NOT NULL, -- URL to third-party storage (Google Drive, Dropbox, S3, etc.)
    file_size_mb DECIMAL(10, 2), -- File size in megabytes
    storage_provider ENUM('Google Drive', 'Dropbox', 'OneDrive', 'AWS S3', 'Azure Blob', 'Local', 'Other'),
    thumbnail_url VARCHAR(500), -- Optional thumbnail/preview image
    uploaded_by INT NOT NULL, -- user_id (usually teacher)
    upload_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_modified DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_downloadable BOOLEAN DEFAULT TRUE,
    requires_authentication BOOLEAN DEFAULT FALSE,
    view_count INT DEFAULT 0,
    download_count INT DEFAULT 0,
    status ENUM('Active', 'Archived', 'Deleted') DEFAULT 'Active',
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
    FOREIGN KEY (course_id) REFERENCES courses(course_id) ON DELETE CASCADE,
    FOREIGN KEY (uploaded_by) REFERENCES users(user_id) ON DELETE CASCADE,
    CHECK (class_id IS NOT NULL OR course_id IS NOT NULL) -- Must belong to either class or course
);
```

### 25. Assignment_Materials
Link materials to specific assignments

```sql
CREATE TABLE assignment_materials (
    assignment_material_id INT PRIMARY KEY AUTO_INCREMENT,
    assignment_id INT NOT NULL,
    material_id INT NOT NULL,
    is_required BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (assignment_id) REFERENCES assignments(assignment_id) ON DELETE CASCADE,
    FOREIGN KEY (material_id) REFERENCES course_materials(material_id) ON DELETE CASCADE,
    UNIQUE KEY (assignment_id, material_id)
);
```

### 26. Student_Submissions
Store student assignment submissions (links to uploaded files)

```sql
CREATE TABLE student_submissions (
    submission_id INT PRIMARY KEY AUTO_INCREMENT,
    enrollment_id INT NOT NULL,
    assignment_id INT NOT NULL,
    submission_url VARCHAR(500), -- Link to student's uploaded work
    submission_text TEXT, -- For text-based submissions
    file_type VARCHAR(50),
    file_size_mb DECIMAL(10, 2),
    storage_provider ENUM('Google Drive', 'Dropbox', 'OneDrive', 'AWS S3', 'Azure Blob', 'Local', 'Other'),
    submitted_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_late BOOLEAN DEFAULT FALSE,
    submission_status ENUM('Draft', 'Submitted', 'Resubmitted', 'Graded') DEFAULT 'Submitted',
    version INT DEFAULT 1, -- Track resubmissions
    FOREIGN KEY (enrollment_id) REFERENCES enrollments(enrollment_id) ON DELETE CASCADE,
    FOREIGN KEY (assignment_id) REFERENCES assignments(assignment_id) ON DELETE CASCADE
);
```

### 27. Material_Access_Log
Track who accessed which materials (for analytics and compliance)

```sql
CREATE TABLE material_access_log (
    access_log_id INT PRIMARY KEY AUTO_INCREMENT,
    material_id INT NOT NULL,
    user_id INT NOT NULL,
    access_type ENUM('View', 'Download', 'Share') NOT NULL,
    access_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(45),
    user_agent TEXT,
    FOREIGN KEY (material_id) REFERENCES course_materials(material_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);
```

### 28. Resource_Categories
Organize materials into categories/folders

```sql
CREATE TABLE resource_categories (
    category_id INT PRIMARY KEY AUTO_INCREMENT,
    category_name VARCHAR(100) NOT NULL,
    parent_category_id INT, -- For nested categories
    description TEXT,
    icon_url VARCHAR(255),
    display_order INT DEFAULT 0,
    FOREIGN KEY (parent_category_id) REFERENCES resource_categories(category_id) ON DELETE CASCADE
);
```

### 29. Material_Categories
Many-to-many relationship between materials and categories

```sql
CREATE TABLE material_categories (
    material_category_id INT PRIMARY KEY AUTO_INCREMENT,
    material_id INT NOT NULL,
    category_id INT NOT NULL,
    FOREIGN KEY (material_id) REFERENCES course_materials(material_id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES resource_categories(category_id) ON DELETE CASCADE,
    UNIQUE KEY (material_id, category_id)
);
```

### 30. Material_Permissions
Fine-grained permissions for materials (who can view/edit)

```sql
CREATE TABLE material_permissions (
    permission_id INT PRIMARY KEY AUTO_INCREMENT,
    material_id INT NOT NULL,
    role_id INT, -- NULL if permission is for specific user
    user_id INT, -- NULL if permission is for role
    can_view BOOLEAN DEFAULT TRUE,
    can_download BOOLEAN DEFAULT TRUE,
    can_edit BOOLEAN DEFAULT FALSE,
    can_delete BOOLEAN DEFAULT FALSE,
    granted_by INT NOT NULL, -- user_id who granted permission
    granted_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    expiry_date DATETIME, -- Optional expiration
    FOREIGN KEY (material_id) REFERENCES course_materials(material_id) ON DELETE CASCADE,
    FOREIGN KEY (role_id) REFERENCES roles(role_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (granted_by) REFERENCES users(user_id) ON DELETE CASCADE,
    CHECK (role_id IS NOT NULL OR user_id IS NOT NULL) -- Must specify either role or user
);
```

## Indexes for Performance

```sql
-- Users table indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_status ON users(status);

-- Students table indexes
CREATE INDEX idx_students_student_number ON students(student_number);
CREATE INDEX idx_students_grade_level ON students(current_grade_level);

-- Teachers table indexes
CREATE INDEX idx_teachers_employee_number ON teachers(employee_number);
CREATE INDEX idx_teachers_department ON teachers(department);

-- Enrollments indexes
CREATE INDEX idx_enrollments_student ON enrollments(student_id);
CREATE INDEX idx_enrollments_class ON enrollments(class_id);

-- Attendance indexes
CREATE INDEX idx_attendance_date ON attendance(attendance_date);
CREATE INDEX idx_attendance_enrollment ON attendance(enrollment_id);

-- Grades indexes
CREATE INDEX idx_grades_enrollment ON grades(enrollment_id);
CREATE INDEX idx_grades_assignment ON grades(assignment_id);

-- Course materials indexes
CREATE INDEX idx_materials_class ON course_materials(class_id);
CREATE INDEX idx_materials_course ON course_materials(course_id);
CREATE INDEX idx_materials_type ON course_materials(material_type);
CREATE INDEX idx_materials_uploaded_by ON course_materials(uploaded_by);
CREATE INDEX idx_materials_status ON course_materials(status);

-- Student submissions indexes
CREATE INDEX idx_submissions_enrollment ON student_submissions(enrollment_id);
CREATE INDEX idx_submissions_assignment ON student_submissions(assignment_id);
CREATE INDEX idx_submissions_status ON student_submissions(submission_status);

-- Material access log indexes
CREATE INDEX idx_access_log_material ON material_access_log(material_id);
CREATE INDEX idx_access_log_user ON material_access_log(user_id);
CREATE INDEX idx_access_log_date ON material_access_log(access_date);
```

## Key Features of This Schema

1. **User Management**: Centralized user table with role-based access control
2. **Student Management**: Complete student profiles with emergency contacts and medical info
3. **Teacher Management**: Teacher profiles with employment and qualification details
4. **Course Management**: Flexible course and class structure
5. **Academic Tracking**: Grades, assignments, and attendance
6. **Financial Management**: Fee tracking and payment processing
7. **Communication**: Announcements and events system
8. **Library Management**: Book inventory and loan tracking
9. **Parent Portal**: Parent accounts linked to students
10. **Course Materials Management**: Store and organize links to third-party resources (PDFs, presentations, videos, documents)
11. **Student Submissions**: Track student work submissions with file links
12. **Material Access Control**: Fine-grained permissions and access tracking
13. **Resource Organization**: Categorize materials into folders/categories

## Next Steps

1. Set up the database and create all tables
2. Populate initial data (roles, academic years, departments)
3. Create stored procedures for common operations
4. Implement views for reporting
5. Set up appropriate user permissions
6. Create backup and maintenance procedures
# Course Materials Management - Usage Examples

## Overview
The enhanced schema now supports storing links to course materials hosted on third-party services like Google Drive, Dropbox, AWS S3, OneDrive, and other cloud storage providers.

## New Tables Added

1. **course_materials** - Main table storing material metadata and URLs
2. **assignment_materials** - Links materials to specific assignments
3. **student_submissions** - Stores student work submissions with file links
4. **material_access_log** - Tracks who viewed/downloaded materials
5. **resource_categories** - Organizes materials into folders/categories
6. **material_categories** - Links materials to categories (many-to-many)
7. **material_permissions** - Fine-grained access control for materials

## Use Cases and Examples

### 1. Teacher Uploads a PDF Lecture to Google Drive

```sql
-- Teacher uploads "Introduction to Algebra" PDF
INSERT INTO course_materials (
    class_id, 
    title, 
    description,
    material_type, 
    file_url, 
    file_size_mb,
    storage_provider,
    uploaded_by
) VALUES (
    101, -- Math class ID
    'Introduction to Algebra - Chapter 1',
    'Fundamental concepts of algebraic expressions',
    'PDF',
    'https://drive.google.com/file/d/1a2b3c4d5e6f/view',
    2.5,
    'Google Drive',
    250 -- teacher user_id
);
```

### 2. Link a Video Tutorial to an Assignment

```sql
-- First, add the video to course materials
INSERT INTO course_materials (
    class_id,
    title,
    material_type,
    file_url,
    storage_provider,
    uploaded_by
) VALUES (
    101,
    'Quadratic Equations Tutorial',
    'Video',
    'https://www.youtube.com/watch?v=abc123',
    'Other',
    250
);

-- Then link it to an assignment
INSERT INTO assignment_materials (
    assignment_id,
    material_id,
    is_required
) VALUES (
    501, -- homework assignment ID
    LAST_INSERT_ID(), -- the video we just added
    TRUE
);
```

### 3. Student Submits Assignment via Dropbox Link

```sql
INSERT INTO student_submissions (
    enrollment_id,
    assignment_id,
    submission_url,
    file_type,
    file_size_mb,
    storage_provider,
    is_late
) VALUES (
    1001, -- student's enrollment ID
    501, -- assignment ID
    'https://www.dropbox.com/s/abc123/assignment1.pdf',
    'PDF',
    1.2,
    'Dropbox',
    FALSE
);
```

### 4. Organize Materials into Categories

```sql
-- Create category structure
INSERT INTO resource_categories (category_name, description) 
VALUES ('Mathematics', 'All math resources');

INSERT INTO resource_categories (category_name, parent_category_id, description)
VALUES ('Algebra', 1, 'Algebra-specific materials');

-- Link a material to a category
INSERT INTO material_categories (material_id, category_id)
VALUES (1, 2); -- Link material to "Algebra" category
```

### 5. Grant Special Access Permissions

```sql
-- Give a specific student extended access to a material
INSERT INTO material_permissions (
    material_id,
    user_id,
    can_view,
    can_download,
    can_edit,
    granted_by,
    expiry_date
) VALUES (
    15, -- study guide material
    3005, -- student with accommodations
    TRUE,
    TRUE,
    FALSE,
    250, -- granted by teacher
    '2024-12-31' -- expires end of year
);
```

### 6. Track Material Access for Analytics

```sql
-- Automatically log when a student views a material
INSERT INTO material_access_log (
    material_id,
    user_id,
    access_type,
    ip_address
) VALUES (
    15,
    3005,
    'View',
    '192.168.1.100'
);
```

## Common Queries

### Get All Materials for a Class

```sql
SELECT 
    cm.title,
    cm.material_type,
    cm.file_url,
    cm.upload_date,
    CONCAT(u.first_name, ' ', u.last_name) as uploaded_by_name
FROM course_materials cm
JOIN users u ON cm.uploaded_by = u.user_id
WHERE cm.class_id = 101
AND cm.status = 'Active'
ORDER BY cm.upload_date DESC;
```

### Get All Required Materials for an Assignment

```sql
SELECT 
    cm.title,
    cm.material_type,
    cm.file_url,
    am.is_required
FROM assignments a
JOIN assignment_materials am ON a.assignment_id = am.assignment_id
JOIN course_materials cm ON am.material_id = cm.material_id
WHERE a.assignment_id = 501;
```

### Check if Student Has Submitted Assignment

```sql
SELECT 
    a.title as assignment_title,
    a.due_date,
    ss.submission_url,
    ss.submitted_date,
    ss.is_late,
    ss.submission_status
FROM assignments a
LEFT JOIN student_submissions ss ON a.assignment_id = ss.assignment_id
LEFT JOIN enrollments e ON ss.enrollment_id = e.enrollment_id
WHERE e.student_id = 2001
AND a.assignment_id = 501;
```

### Get Most Accessed Materials

```sql
SELECT 
    cm.title,
    cm.material_type,
    COUNT(mal.access_log_id) as total_accesses,
    SUM(CASE WHEN mal.access_type = 'Download' THEN 1 ELSE 0 END) as downloads,
    SUM(CASE WHEN mal.access_type = 'View' THEN 1 ELSE 0 END) as views
FROM course_materials cm
LEFT JOIN material_access_log mal ON cm.material_id = mal.material_id
WHERE cm.class_id = 101
GROUP BY cm.material_id
ORDER BY total_accesses DESC
LIMIT 10;
```

### Get Materials by Category

```sql
SELECT 
    rc.category_name,
    cm.title,
    cm.material_type,
    cm.file_url
FROM resource_categories rc
JOIN material_categories mc ON rc.category_id = mc.category_id
JOIN course_materials cm ON mc.material_id = cm.material_id
WHERE rc.category_name = 'Algebra'
ORDER BY cm.title;
```

### Get All Submissions for an Assignment with Student Names

```sql
SELECT 
    CONCAT(u.first_name, ' ', u.last_name) as student_name,
    s.student_number,
    ss.submission_url,
    ss.submitted_date,
    ss.is_late,
    ss.submission_status,
    g.points_earned
FROM assignments a
JOIN student_submissions ss ON a.assignment_id = ss.assignment_id
JOIN enrollments e ON ss.enrollment_id = e.enrollment_id
JOIN students s ON e.student_id = s.student_id
JOIN users u ON s.user_id = u.user_id
LEFT JOIN grades g ON e.enrollment_id = g.enrollment_id AND a.assignment_id = g.assignment_id
WHERE a.assignment_id = 501
ORDER BY ss.submitted_date;
```

## Storage Provider Integration Tips

### Google Drive
- URL format: `https://drive.google.com/file/d/{FILE_ID}/view`
- Ensure files are set to "Anyone with the link can view"
- Consider using Google Drive API for programmatic uploads

### Dropbox
- URL format: `https://www.dropbox.com/s/{FILE_ID}/filename.ext`
- Use `?dl=1` parameter for direct download links
- Dropbox API can be used for file management

### AWS S3
- URL format: `https://{bucket}.s3.{region}.amazonaws.com/{key}`
- Use pre-signed URLs for temporary access
- Consider S3 lifecycle policies for old materials

### OneDrive
- URL format: `https://1drv.ms/{SHORT_ID}`
- Use Microsoft Graph API for integration
- Support both personal and business accounts

### Azure Blob Storage
- URL format: `https://{account}.blob.core.windows.net/{container}/{blob}`
- Use SAS tokens for secure access
- Good for large files and media

## Security Considerations

1. **Never store actual files in the database** - Only store URLs/references
2. **Validate file URLs** before storing them
3. **Use the material_permissions table** for fine-grained access control
4. **Log all access** via material_access_log for audit trails
5. **Set appropriate expiry dates** for time-limited materials
6. **Regularly clean up** archived or deleted materials
7. **Verify storage provider links** are still valid periodically

## Best Practices

1. **Naming Convention**: Use clear, descriptive titles for materials
2. **File Organization**: Use categories to organize materials logically
3. **Version Control**: Use the `version` field in student_submissions for tracking revisions
4. **Access Tracking**: Monitor the access logs to understand material usage
5. **Cleanup**: Regularly archive old materials to keep the active list manageable
6. **Thumbnails**: Store thumbnail URLs for preview functionality
7. **File Size**: Track file sizes to monitor storage usage across providers

## Example Application Flow

### Teacher Workflow
1. Teacher uploads file to Google Drive
2. Teacher gets shareable link from Google Drive
3. Teacher creates entry in `course_materials` with the link
4. Optionally links material to assignment via `assignment_materials`
5. Students can now access the material through the portal

### Student Workflow
1. Student views assignment and required materials
2. Student clicks on material link (tracked in `material_access_log`)
3. Student completes work and uploads to their preferred cloud storage
4. Student submits link via `student_submissions`
5. Teacher receives notification and can access student's work

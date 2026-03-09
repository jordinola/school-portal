import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'School Portal API',
      version: '1.0.0',
      description: 'REST API for the School Portal management system',
      contact: {
        name: 'School Portal Team',
      },
    },
    servers: [
      {
        url: process.env.API_URL || 'http://localhost:4000',
        description: 'Development server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        // Auth
        LoginRequest: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 6 },
          },
        },
        RegisterRequest: {
          type: 'object',
          required: ['username', 'email', 'password', 'firstName', 'lastName'],
          properties: {
            username: { type: 'string' },
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 6 },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
          },
        },
        AuthResponse: {
          type: 'object',
          properties: {
            token: { type: 'string' },
            user: { $ref: '#/components/schemas/User' },
          },
        },
        User: {
          type: 'object',
          properties: {
            userId: { type: 'integer' },
            username: { type: 'string' },
            email: { type: 'string' },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            roles: { type: 'array', items: { type: 'string' } },
          },
        },
        Student: {
          type: 'object',
          properties: {
            studentId: { type: 'integer' },
            studentNumber: { type: 'string' },
            user: { $ref: '#/components/schemas/User' },
            status: {
              type: 'string',
              enum: ['Active', 'Inactive', 'Graduated', 'Dropped'],
            },
          },
        },
        CreateStudentRequest: {
          type: 'object',
          required: ['username', 'email', 'password', 'firstName', 'lastName'],
          properties: {
            username: { type: 'string' },
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 6 },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            dateOfBirth: { type: 'string', format: 'date', nullable: true },
            address: { type: 'string', nullable: true },
            phoneNumber: { type: 'string', nullable: true },
          },
        },
        UpdateStudentRequest: {
          type: 'object',
          properties: {
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            dateOfBirth: { type: 'string', format: 'date', nullable: true },
            address: { type: 'string', nullable: true },
            phoneNumber: { type: 'string', nullable: true },
            status: {
              type: 'string',
              enum: ['Active', 'Inactive', 'Graduated', 'Dropped'],
            },
          },
        },
        Teacher: {
          type: 'object',
          properties: {
            teacherId: { type: 'integer' },
            employeeNumber: { type: 'string' },
            specialization: { type: 'string' },
            user: { $ref: '#/components/schemas/User' },
          },
        },
        CreateTeacherRequest: {
          type: 'object',
          required: ['username', 'email', 'password', 'firstName', 'lastName'],
          properties: {
            username: { type: 'string' },
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 6 },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            specialization: { type: 'string', nullable: true },
            phoneNumber: { type: 'string', nullable: true },
          },
        },
        Course: {
          type: 'object',
          properties: {
            courseId: { type: 'integer' },
            courseCode: { type: 'string' },
            courseName: { type: 'string' },
            description: { type: 'string' },
            credits: { type: 'integer' },
            status: { type: 'string', enum: ['Active', 'Inactive', 'Archived'] },
          },
        },
        Enrollment: {
          type: 'object',
          properties: {
            enrollmentId: { type: 'integer' },
            studentId: { type: 'integer' },
            classId: { type: 'integer' },
            status: { type: 'string', enum: ['Active', 'Dropped', 'Completed'] },
            finalGrade: { type: 'number', nullable: true },
          },
        },
        EnrollRequest: {
          type: 'object',
          required: ['studentId', 'classId'],
          properties: {
            studentId: { type: 'integer' },
            classId: { type: 'integer' },
          },
        },
        AttendanceRecord: {
          type: 'object',
          properties: {
            attendanceId: { type: 'integer' },
            studentId: { type: 'integer' },
            classId: { type: 'integer' },
            date: { type: 'string', format: 'date' },
            status: { type: 'string', enum: ['Present', 'Absent', 'Late', 'Excused'] },
            notes: { type: 'string', nullable: true },
          },
        },
        MarkAttendanceRequest: {
          type: 'object',
          required: ['studentId', 'classId', 'date', 'status'],
          properties: {
            studentId: { type: 'integer' },
            classId: { type: 'integer' },
            date: { type: 'string', format: 'date' },
            status: { type: 'string', enum: ['Present', 'Absent', 'Late', 'Excused'] },
            notes: { type: 'string', nullable: true },
          },
        },
        BulkAttendanceRequest: {
          type: 'object',
          required: ['classId', 'date', 'records'],
          properties: {
            classId: { type: 'integer' },
            date: { type: 'string', format: 'date' },
            records: {
              type: 'array',
              items: {
                type: 'object',
                required: ['studentId', 'status'],
                properties: {
                  studentId: { type: 'integer' },
                  status: { type: 'string', enum: ['Present', 'Absent', 'Late', 'Excused'] },
                  notes: { type: 'string', nullable: true },
                },
              },
            },
          },
        },
        PaginatedResponse: {
          type: 'object',
          properties: {
            data: { type: 'array', items: {} },
            total: { type: 'integer' },
            page: { type: 'integer' },
            limit: { type: 'integer' },
            totalPages: { type: 'integer' },
          },
        },
        Error: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            message: { type: 'string' },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: 'Auth', description: 'Authentication endpoints' },
      { name: 'Users', description: 'User profile management' },
      { name: 'Students', description: 'Student management' },
      { name: 'Teachers', description: 'Teacher management' },
      { name: 'Courses', description: 'Course management' },
      { name: 'Classes', description: 'Class sections' },
      { name: 'Enrollments', description: 'Student enrollment' },
      { name: 'Attendance', description: 'Attendance tracking' },
      { name: 'Assignments', description: 'Assignments & submissions' },
      { name: 'Grades', description: 'Grade management' },
      { name: 'Materials', description: 'Course materials' },
      { name: 'Announcements', description: 'Announcements' },
      { name: 'Messages', description: 'Direct messaging' },
      { name: 'Notifications', description: 'Notifications' },
      { name: 'Analytics', description: 'Analytics & dashboards' },
      { name: 'Calendar', description: 'Calendar events' },
    ],
  },
  apis: ['./src/routes/*.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);

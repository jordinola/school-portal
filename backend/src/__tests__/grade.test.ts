/**
 * Grade route integration tests.
 *
 * Tests POST /api/grades and PUT /api/grades/:id using the `score` string field.
 * Prisma is mocked globally via setup.ts. JWT is spied on to simulate auth.
 */
import request from 'supertest';
import { app } from '../app';
import { prisma } from '../lib/prisma';
import * as jwtUtils from '../utils/jwt';

const mockPrisma = prisma as jest.Mocked<typeof prisma>;

function authenticateAs(role: string) {
  jest.spyOn(jwtUtils, 'verifyToken').mockReturnValue({ userId: 1, roles: [role] });
}

const mockGrade = {
  gradeId: 1,
  enrollmentId: 10,
  assignmentId: 5,
  score: 'AD',
  feedback: 'Well done',
  gradedDate: new Date(),
  gradedBy: null,
  submissionDate: null,
};

describe('Grade Routes', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('POST /api/grades', () => {
    it('should return 401 when no token is provided', async () => {
      const res = await request(app)
        .post('/api/grades')
        .send({ enrollmentId: 10, assignmentId: 5, score: 'AD' });
      expect(res.status).toBe(401);
    });

    it('should return 400 when required fields are missing', async () => {
      authenticateAs('Teacher');
      const res = await request(app)
        .post('/api/grades')
        .set('Authorization', 'Bearer mock.token')
        .send({ enrollmentId: 10 }); // missing assignmentId and score
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('POST /api/grades — happy paths (enabled in Task 2)', () => {
    it('should create a grade with score "AD" and return 201', async () => {
      authenticateAs('Teacher');
      (mockPrisma.grade.findFirst as jest.Mock).mockResolvedValue(null);
      (mockPrisma.grade.create as jest.Mock).mockResolvedValue(mockGrade);
      const res = await request(app)
        .post('/api/grades')
        .set('Authorization', 'Bearer mock.token')
        .send({ enrollmentId: 10, assignmentId: 5, score: 'AD', feedback: 'Well done' });
      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({ score: 'AD', enrollmentId: 10 });
    });

    it('should update an existing grade when one already exists', async () => {
      authenticateAs('Teacher');
      (mockPrisma.grade.findFirst as jest.Mock).mockResolvedValue(mockGrade);
      (mockPrisma.grade.update as jest.Mock).mockResolvedValue({ ...mockGrade, score: 'B' });
      const res = await request(app)
        .post('/api/grades')
        .set('Authorization', 'Bearer mock.token')
        .send({ enrollmentId: 10, assignmentId: 5, score: 'B' });
      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({ score: 'B' });
      expect(prisma.grade.update).toHaveBeenCalled();
    });

    it('should accept a numeric string score "17" for secondary level', async () => {
      authenticateAs('Teacher');
      (mockPrisma.grade.findFirst as jest.Mock).mockResolvedValue(null);
      (mockPrisma.grade.create as jest.Mock).mockResolvedValue({ ...mockGrade, score: '17' });
      const res = await request(app)
        .post('/api/grades')
        .set('Authorization', 'Bearer mock.token')
        .send({ enrollmentId: 10, assignmentId: 5, score: '17' });
      expect(res.status).toBe(201);
      expect(res.body.data.score).toBe('17');
    });
  });

  describe('PUT /api/grades/:gradeId (enabled in Task 2)', () => {
    it('should return 401 when no token is provided', async () => {
      const res = await request(app).put('/api/grades/1').send({ score: 'A' });
      expect(res.status).toBe(401);
    });

    it('should return 403 when role is Student', async () => {
      authenticateAs('Student');

      const res = await request(app)
        .put('/api/grades/1')
        .set('Authorization', 'Bearer mock.token')
        .send({ score: 'A' });

      expect(res.status).toBe(403);
    });

    it('should return 404 when the grade does not exist', async () => {
      authenticateAs('Teacher');
      (mockPrisma.grade.findUnique as jest.Mock).mockResolvedValue(null);
      const res = await request(app)
        .put('/api/grades/999')
        .set('Authorization', 'Bearer mock.token')
        .send({ score: 'A' });
      expect(res.status).toBe(404);
    });

    it('should update score and return 200', async () => {
      authenticateAs('Teacher');
      (mockPrisma.grade.findUnique as jest.Mock).mockResolvedValue(mockGrade);
      (mockPrisma.grade.update as jest.Mock).mockResolvedValue({ ...mockGrade, score: 'A' });
      const res = await request(app)
        .put('/api/grades/1')
        .set('Authorization', 'Bearer mock.token')
        .send({ score: 'A' });
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ score: 'A' });
    });

    it('should update feedback without changing score', async () => {
      authenticateAs('Teacher');
      (mockPrisma.grade.findUnique as jest.Mock).mockResolvedValue(mockGrade);
      (mockPrisma.grade.update as jest.Mock).mockResolvedValue({ ...mockGrade, feedback: 'Updated feedback' });
      const res = await request(app)
        .put('/api/grades/1')
        .set('Authorization', 'Bearer mock.token')
        .send({ feedback: 'Updated feedback' });
      expect(res.status).toBe(200);
      expect(res.body.data.feedback).toBe('Updated feedback');
    });
  });
});

// ─── GET /api/assignments/:id/grades ─────────────────────────────────────

describe('GET /api/assignments/:assignmentId/grades', () => {
  it('should return 401 when no token is provided', async () => {
    const res = await request(app).get('/api/assignments/5/grades');
    expect(res.status).toBe(401);
  });

  it('should return 404 when the assignment does not exist', async () => {
    authenticateAs('Teacher');
    (mockPrisma.assignment.findUnique as jest.Mock).mockResolvedValue(null);

    const res = await request(app)
      .get('/api/assignments/999/grades')
      .set('Authorization', 'Bearer mock.token');

    expect(res.status).toBe(404);
  });

  it('should return the correct shape with schoolLevelType and students array', async () => {
    authenticateAs('Teacher');

    (mockPrisma.assignment.findUnique as jest.Mock).mockResolvedValue({
      assignmentId: 5,
      title: 'Multiplicación',
      assignmentType: 'Homework',
      dueDate: new Date('2026-04-10'),
      class: {
        classId: 1,
        section: {
          gradeLevel: {
            schoolLevel: { type: 'Primary' },
          },
        },
        enrollments: [
          {
            enrollmentId: 10,
            student: { user: { firstName: 'Maria', lastName: 'García' } },
            grades: [{ gradeId: 1, score: 'AD', feedback: 'Excelente' }],
          },
          {
            enrollmentId: 11,
            student: { user: { firstName: 'Carlos', lastName: 'López' } },
            grades: [],
          },
        ],
      },
    });

    const res = await request(app)
      .get('/api/assignments/5/grades')
      .set('Authorization', 'Bearer mock.token');

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      assignment: { title: 'Multiplicación', assignmentType: 'Homework' },
      schoolLevelType: 'Primary',
    });
    expect(res.body.data.students).toHaveLength(2);
    expect(res.body.data.students[0]).toMatchObject({
      enrollmentId: 10,
      studentName: 'Maria García',
      gradeId: 1,
      score: 'AD',
    });
    expect(res.body.data.students[1]).toMatchObject({
      enrollmentId: 11,
      gradeId: null,
      score: null,
    });
  });

  it('should resolve schoolLevelType as "Secondary" for secondary classes', async () => {
    authenticateAs('Teacher');
    (mockPrisma.assignment.findUnique as jest.Mock).mockResolvedValue({
      assignmentId: 6,
      title: 'Algebra Exam',
      assignmentType: 'Exam',
      dueDate: null,
      class: {
        classId: 2,
        section: {
          gradeLevel: {
            schoolLevel: { type: 'Secondary' },
          },
        },
        enrollments: [],
      },
    });

    const res = await request(app)
      .get('/api/assignments/6/grades')
      .set('Authorization', 'Bearer mock.token');

    expect(res.status).toBe(200);
    expect(res.body.data.schoolLevelType).toBe('Secondary');
    expect(res.body.data.students).toHaveLength(0);
  });
});

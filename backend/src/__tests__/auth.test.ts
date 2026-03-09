/**
 * Auth route integration tests.
 *
 * Uses Supertest to fire HTTP requests through the full Express app stack.
 * Prisma is mocked globally via setup.ts, so no database is required.
 * JWT utils are spied on per-test to control token signing/verification.
 */
import request from 'supertest';
import { app } from '../app';
import { prisma } from '../lib/prisma';
import * as hashUtils from '../utils/hash';
import * as jwtUtils from '../utils/jwt';

// Cast to jest.Mocked so TypeScript understands the mock methods.
const mockPrisma = prisma as jest.Mocked<typeof prisma>;

describe('Auth Routes', () => {
  // ─── POST /api/auth/login ──────────────────────────────────────────────────

  describe('POST /api/auth/login', () => {
    it('should return 401 when the username does not exist', async () => {
      // The login service calls prisma.user.findUnique({ where: { username } })
      // and throws 'Invalid credentials' when the result is null.
      (mockPrisma.user.findUnique as jest.Mock).mockResolvedValue(null);

      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'nobody', password: 'password123' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('should return 401 when the user account is not Active', async () => {
      (mockPrisma.user.findUnique as jest.Mock).mockResolvedValue({
        userId: 2,
        username: 'inactive',
        email: 'inactive@test.com',
        passwordHash: 'hashed',
        status: 'Inactive', // loginUser checks status !== 'Active'
        roles: [{ role: { roleName: 'Student' } }],
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'inactive', password: 'password123' });

      expect(res.status).toBe(401);
    });

    it('should return 401 when the password is incorrect', async () => {
      (mockPrisma.user.findUnique as jest.Mock).mockResolvedValue({
        userId: 1,
        username: 'testuser',
        email: 'user@test.com',
        passwordHash: 'hashed_value',
        status: 'Active',
        roles: [{ role: { roleName: 'Student' } }],
      });
      jest.spyOn(hashUtils, 'comparePassword').mockResolvedValue(false);

      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'testuser', password: 'wrongpassword' });

      expect(res.status).toBe(401);
    });

    it('should return 200 with a token and user object on valid credentials', async () => {
      (mockPrisma.user.findUnique as jest.Mock).mockResolvedValue({
        userId: 1,
        username: 'testuser',
        email: 'user@test.com',
        firstName: 'Test',
        lastName: 'User',
        passwordHash: 'hashed_value',
        status: 'Active',
        roles: [{ role: { roleName: 'Student' } }],
      });
      jest.spyOn(hashUtils, 'comparePassword').mockResolvedValue(true);
      jest.spyOn(jwtUtils, 'signToken').mockReturnValue('mock.jwt.token');

      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'testuser', password: 'correctpassword' });

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('token', 'mock.jwt.token');
      expect(res.body.data).toHaveProperty('user');
      expect(res.body.data.user).toMatchObject({
        id: 1,
        username: 'testuser',
        email: 'user@test.com',
        roles: ['Student'],
      });
    });
  });

  // ─── GET /api/auth/me ─────────────────────────────────────────────────────

  describe('GET /api/auth/me', () => {
    it('should return 401 when no Authorization header is provided', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('should return 401 when an invalid token is provided', async () => {
      jest.spyOn(jwtUtils, 'verifyToken').mockImplementation(() => {
        throw new Error('invalid signature');
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer bad.token.value');

      expect(res.status).toBe(401);
    });

    it('should return 200 with the authenticated user profile on a valid token', async () => {
      jest.spyOn(jwtUtils, 'verifyToken').mockReturnValue({
        userId: 1,
        roles: ['Student'],
      });

      // getCurrentUser uses prisma.user.findUnique with a select
      (mockPrisma.user.findUnique as jest.Mock).mockResolvedValue({
        userId: 1,
        username: 'testuser',
        email: 'user@test.com',
        firstName: 'Test',
        lastName: 'User',
        phoneNumber: null,
        dateOfBirth: null,
        gender: null,
        address: null,
        city: null,
        state: null,
        postalCode: null,
        country: null,
        profilePictureUrl: null,
        status: 'Active',
        createdAt: new Date('2025-01-01'),
        updatedAt: new Date('2025-01-01'),
        roles: [{ role: { roleName: 'Student' } }],
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer mock.jwt.token');

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        userId: 1,
        username: 'testuser',
        email: 'user@test.com',
        roles: ['Student'],
      });
    });
  });

  // ─── POST /api/auth/logout ────────────────────────────────────────────────

  describe('POST /api/auth/logout', () => {
    it('should return 401 when no token is provided', async () => {
      const res = await request(app).post('/api/auth/logout');
      expect(res.status).toBe(401);
    });

    it('should return 200 with a success message when authenticated', async () => {
      jest.spyOn(jwtUtils, 'verifyToken').mockReturnValue({
        userId: 1,
        roles: ['Student'],
      });

      const res = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', 'Bearer mock.jwt.token');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('message');
    });
  });
});

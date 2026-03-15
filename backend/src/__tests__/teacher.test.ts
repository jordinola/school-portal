import { prisma } from '../lib/prisma';
import * as teacherService from '../services/teacher.service';

describe('Teacher Service', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  describe('resetPassword', () => {
    it('should hash a new temp password and update the user record', async () => {
      (prisma.teacher.findUnique as jest.Mock).mockResolvedValue({
        teacherId: 1, userId: 42, user: { userId: 42 },
      });
      (prisma.user.update as jest.Mock).mockResolvedValue({ userId: 42 });

      const result = await teacherService.resetPassword(1);

      expect(result.tempPassword).toBeDefined();
      expect(typeof result.tempPassword).toBe('string');
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 42 },
          data: expect.objectContaining({ passwordHash: expect.any(String) }),
        })
      );
    });

    it('should throw if teacher not found', async () => {
      (prisma.teacher.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(teacherService.resetPassword(999)).rejects.toThrow('Teacher not found');
    });
  });
});

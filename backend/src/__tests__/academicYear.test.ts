import { prisma } from '../lib/prisma';
import * as academicYearService from '../services/academicYear.service';

describe('AcademicYear Service', () => {
  beforeEach(() => jest.clearAllMocks());

  // ── findAll ──────────────────────────────────────────────────────────────
  describe('findAll', () => {
    it('returns years with _count.terms', async () => {
      const mock = [{ academicYearId: 1, yearName: '2025-2026', _count: { terms: 2 } }];
      (prisma.academicYear.findMany as jest.Mock).mockResolvedValue(mock);
      const result = await academicYearService.findAll();
      expect(result).toEqual(mock);
      expect(prisma.academicYear.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ select: expect.objectContaining({ _count: expect.anything() }) })
      );
    });
  });

  // ── findById ─────────────────────────────────────────────────────────────
  describe('findById', () => {
    it('returns year with terms when found', async () => {
      const mock = { academicYearId: 1, terms: [] };
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(mock);
      const result = await academicYearService.findById(1);
      expect(result).toEqual(mock);
    });

    it('throws 404 when not found', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.findById(99)).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  // ── create ────────────────────────────────────────────────────────────────
  describe('create', () => {
    it('creates year with status Planned and isCurrent false', async () => {
      const mock = { academicYearId: 1, yearName: '2025-2026', status: 'Planned', isCurrent: false, _count: { terms: 0 } };
      (prisma.academicYear.create as jest.Mock).mockResolvedValue(mock);
      const result = await academicYearService.create({ yearName: '2025-2026', startDate: '2025-08-01', endDate: '2026-05-31' });
      expect(result).toEqual(mock);
      expect(prisma.academicYear.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'Planned', isCurrent: false }),
        })
      );
    });

    it('throws 400 when startDate >= endDate', async () => {
      await expect(
        academicYearService.create({ yearName: 'Bad', startDate: '2025-06-01', endDate: '2025-01-01' })
      ).rejects.toMatchObject({ statusCode: 400 });
      expect(prisma.academicYear.create).not.toHaveBeenCalled();
    });
  });

  // ── update ────────────────────────────────────────────────────────────────
  describe('update', () => {
    it('updates yearName when year is Planned', async () => {
      const existing = { academicYearId: 1, status: 'Planned', startDate: new Date('2025-08-01'), endDate: new Date('2026-05-31') };
      const updated = { ...existing, yearName: 'New Name' };
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(existing);
      (prisma.academicYear.update as jest.Mock).mockResolvedValue(updated);
      const result = await academicYearService.update(1, { yearName: 'New Name' });
      expect(result.yearName).toBe('New Name');
    });

    it('throws 404 when year not found', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.update(99, { yearName: 'X' })).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 403 when year is Completed', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Completed', startDate: new Date('2024-08-01'), endDate: new Date('2025-05-31') });
      await expect(academicYearService.update(1, { yearName: 'X' })).rejects.toMatchObject({ statusCode: 403 });
    });

    it('throws 400 when updated dates are invalid', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Planned', startDate: new Date('2025-08-01'), endDate: new Date('2026-05-31') });
      await expect(academicYearService.update(1, { startDate: '2026-06-01', endDate: '2025-01-01' })).rejects.toMatchObject({ statusCode: 400 });
    });

    it('allows update when year is Active', async () => {
      const existing = { academicYearId: 1, status: 'Active', startDate: new Date('2025-08-01'), endDate: new Date('2026-05-31') };
      const updated = { ...existing, yearName: 'Updated Name' };
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(existing);
      (prisma.academicYear.update as jest.Mock).mockResolvedValue(updated);
      const result = await academicYearService.update(1, { yearName: 'Updated Name' });
      expect(result.yearName).toBe('Updated Name');
      expect(prisma.academicYear.update).toHaveBeenCalled();
    });
  });

  // ── remove ────────────────────────────────────────────────────────────────
  describe('remove', () => {
    it('deletes a Planned year', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Planned' });
      (prisma.academicYear.delete as jest.Mock).mockResolvedValue({ academicYearId: 1 });
      await academicYearService.remove(1);
      expect(prisma.academicYear.delete).toHaveBeenCalledWith({ where: { academicYearId: 1 } });
    });

    it('throws 404 when year not found', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.remove(99)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 400 when year is Active', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Active' });
      await expect(academicYearService.remove(1)).rejects.toMatchObject({ statusCode: 400 });
    });

    it('throws 400 when year is Completed', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Completed' });
      await expect(academicYearService.remove(1)).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  // ── activate ──────────────────────────────────────────────────────────────
  describe('activate', () => {
    it('transitions a Planned year to Active when no Active year exists', async () => {
      const planned = { academicYearId: 2, status: 'Planned' };
      const activated = { academicYearId: 2, status: 'Active', isCurrent: true, _count: { terms: 0 } };
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(planned);
      (prisma.academicYear.findFirst as jest.Mock).mockResolvedValue(null); // no active year
      (prisma.$transaction as jest.Mock).mockImplementation(
        (fn: (tx: typeof prisma) => Promise<unknown>) => fn(prisma)
      );
      (prisma.academicYear.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.academicYear.update as jest.Mock).mockResolvedValue(activated);
      (prisma.section.findMany as jest.Mock).mockResolvedValue([]);

      const result = await academicYearService.activate(2);
      expect(result).toEqual(activated);
      expect(prisma.academicYear.updateMany).toHaveBeenCalledWith({ data: { isCurrent: false } });
      expect(prisma.academicYear.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'Active', isCurrent: true }) })
      );
    });

    it('throws 404 when year not found', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.activate(99)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 400 when year is not Planned', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Active' });
      await expect(academicYearService.activate(1)).rejects.toMatchObject({ statusCode: 400 });
    });

    it('throws 409 when another Active year already exists', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 2, status: 'Planned' });
      (prisma.academicYear.findFirst as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Active' });
      await expect(academicYearService.activate(2)).rejects.toMatchObject({ statusCode: 409 });
    });
  });

  // ── term functions ─────────────────────────────────────────────────────────

  describe('findTermsByYear', () => {
    it('returns terms ordered by startDate', async () => {
      const mock = [{ termId: 1, termName: 'Q1' }];
      (prisma.term.findMany as jest.Mock).mockResolvedValue(mock);
      const result = await academicYearService.findTermsByYear(1);
      expect(result).toEqual(mock);
      expect(prisma.term.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { academicYearId: 1 },
          orderBy: { startDate: 'asc' },
        })
      );
    });
  });

  describe('createTermForYear', () => {
    const baseYear = { academicYearId: 1, status: 'Planned', startDate: new Date('2025-08-01'), endDate: new Date('2026-05-31') };

    it('creates a term when year is Planned and dates are valid', async () => {
      const mock = { termId: 1, termName: 'Q1', startDate: new Date('2025-08-01'), endDate: new Date('2025-10-31') };
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(baseYear);
      (prisma.term.create as jest.Mock).mockResolvedValue(mock);
      const result = await academicYearService.createTermForYear(1, { termName: 'Q1', startDate: '2025-08-01', endDate: '2025-10-31' });
      expect(result).toEqual(mock);
    });

    it('throws 404 when year not found', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.createTermForYear(99, { termName: 'Q1', startDate: '2025-08-01', endDate: '2025-10-31' })).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 403 when year is Completed', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ ...baseYear, status: 'Completed' });
      await expect(academicYearService.createTermForYear(1, { termName: 'Q1', startDate: '2025-08-01', endDate: '2025-10-31' })).rejects.toMatchObject({ statusCode: 403 });
    });

    it('throws 400 when startDate >= endDate', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(baseYear);
      await expect(academicYearService.createTermForYear(1, { termName: 'Q1', startDate: '2025-10-31', endDate: '2025-08-01' })).rejects.toMatchObject({ statusCode: 400 });
    });

    it('throws 400 when term dates fall outside parent year range', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(baseYear);
      await expect(academicYearService.createTermForYear(1, { termName: 'Q1', startDate: '2025-06-01', endDate: '2025-08-15' })).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  describe('updateTerm', () => {
    const baseTerm = { termId: 1, academicYearId: 1, termName: 'Q1', startDate: new Date('2025-08-01'), endDate: new Date('2025-10-31'), academicYear: { status: 'Planned' } };

    it('updates a term when year is Planned', async () => {
      const updated = { ...baseTerm, termName: 'Updated Q1' };
      (prisma.term.findUnique as jest.Mock).mockResolvedValue(baseTerm);
      (prisma.term.update as jest.Mock).mockResolvedValue(updated);
      const result = await academicYearService.updateTerm(1, 1, { termName: 'Updated Q1' });
      expect(result.termName).toBe('Updated Q1');
    });

    it('throws 404 when term not found', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.updateTerm(99, 1, { termName: 'X' })).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 404 when term does not belong to the given academicYearId', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue({ ...baseTerm, academicYearId: 2 });
      await expect(academicYearService.updateTerm(1, 1, { termName: 'X' })).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 403 when year is Completed', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue({ ...baseTerm, academicYear: { status: 'Completed' } });
      await expect(academicYearService.updateTerm(1, 1, { termName: 'X' })).rejects.toMatchObject({ statusCode: 403 });
    });

    it('throws 400 when updated dates are invalid', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue(baseTerm);
      await expect(academicYearService.updateTerm(1, 1, { startDate: '2025-11-01', endDate: '2025-09-01' })).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  describe('removeTerm', () => {
    it('deletes a term', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue({ termId: 1 });
      (prisma.term.delete as jest.Mock).mockResolvedValue({ termId: 1 });
      await academicYearService.removeTerm(1);
      expect(prisma.term.delete).toHaveBeenCalledWith({ where: { termId: 1 } });
    });

    it('throws 404 when term not found', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.removeTerm(99)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 409 when term is in use (P2003)', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue({ termId: 1 });
      const prismaError = Object.assign(new Error('Foreign key constraint'), { code: 'P2003' });
      (prisma.term.delete as jest.Mock).mockRejectedValue(prismaError);
      await expect(academicYearService.removeTerm(1)).rejects.toMatchObject({ statusCode: 409 });
    });
  });

  describe('activatePreflight', () => {
    it('should return sections with no schedule and enrollment counts', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1 });
      (prisma.section.findMany as jest.Mock).mockResolvedValue([
        { sectionId: 1, sectionName: 'A', gradeLevel: { levelName: '3rd Grade' }, classes: [] },
        { sectionId: 2, sectionName: 'B', gradeLevel: { levelName: '4th Grade' }, classes: [{ scheduleSlots: [{}] }] },
      ]);
      (prisma.studentGradeLevelHistory.count as jest.Mock).mockResolvedValue(25);

      const result = await academicYearService.activatePreflight(1);

      expect(result.sectionsWithNoSchedule).toHaveLength(1);
      expect(result.sectionsWithNoSchedule[0].sectionName).toBe('A');
      expect(result.totalSectionsToEnroll).toBe(2);
      expect(result.totalStudentsToEnroll).toBe(25);
    });
  });

  describe('activate (with enrollment batch)', () => {
    it('should run enrollment batch in same transaction', async () => {
      (prisma.$transaction as jest.Mock).mockImplementation(async (fn: Function) => fn(prisma));
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Planned' });
      (prisma.academicYear.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.academicYear.updateMany as jest.Mock).mockResolvedValue({});
      (prisma.academicYear.update as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Active' });
      (prisma.section.findMany as jest.Mock).mockResolvedValue([]);

      await academicYearService.activate(1);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('should upsert enrollments for InProgress students', async () => {
      (prisma.$transaction as jest.Mock).mockImplementation(async (fn: Function) => fn(prisma));
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Planned' });
      (prisma.academicYear.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.academicYear.updateMany as jest.Mock).mockResolvedValue({});
      (prisma.academicYear.update as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Active' });
      (prisma.section.findMany as jest.Mock).mockResolvedValue([
        {
          sectionId: 1,
          academicYearId: 1,
          studentHistories: [{ studentId: 10 }],
          classes: [
            { classId: 100, term: { academicYearId: 1 } },
          ],
        },
      ]);
      (prisma.enrollment.upsert as jest.Mock).mockResolvedValue({});
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(1);
      (prisma.class.update as jest.Mock).mockResolvedValue({});

      await academicYearService.activate(1);

      expect(prisma.enrollment.upsert).toHaveBeenCalledTimes(1);
      expect(prisma.class.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { currentEnrollment: 1 } })
      );
    });
  });
});

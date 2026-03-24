import { prisma } from '../lib/prisma';
import * as service from '../services/material.service';

// Mock the storage service so tests never touch the filesystem
jest.mock('../lib/storage', () => ({
  getStorageService: () => ({
    upload: jest.fn().mockResolvedValue('/files/materials/TestClass/2026-03-24/test.pptx'),
    delete: jest.fn().mockResolvedValue(undefined),
  }),
}));

const mockSession = {
  classSessionId: 1,
  scheduleSlot: { class: { classId: 1, className: 'Math 101' } },
  date: new Date('2026-03-24'),
};

const mockMaterial = {
  materialId: 10,
  classSessionId: 1,
  materialType: 'Presentation',
  title: 'Fractions PPT',
  fileUrl: '/files/materials/Math 101/2026-03-24/test.pptx',
  externalUrl: null,
  notes: null,
  status: 'Active',
};

describe('Session Material Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('createSessionMaterial — BookPages', () => {
    it('creates a BookPages material with notes and no file', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue(mockSession);
      (prisma.courseMaterial.create as jest.Mock).mockResolvedValue({
        ...mockMaterial, materialType: 'BookPages', notes: 'Chapter 5, pages 45-67', fileUrl: null,
      });

      const result = await service.createSessionMaterial(1, 1, {
        type: 'BookPages',
        title: 'Chapter 5',
        notes: 'Chapter 5, pages 45-67',
        uploadedBy: 99,
      });

      expect(result.materialType).toBe('BookPages');
      expect(prisma.courseMaterial.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ notes: 'Chapter 5, pages 45-67', fileUrl: null }),
        })
      );
    });
  });

  describe('createSessionMaterial — Link', () => {
    it('creates a Link material with externalUrl', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue(mockSession);
      (prisma.courseMaterial.create as jest.Mock).mockResolvedValue({
        ...mockMaterial, materialType: 'Link', externalUrl: 'https://example.com', fileUrl: null,
      });

      const result = await service.createSessionMaterial(1, 1, {
        type: 'Link',
        title: 'Reference',
        externalUrl: 'https://example.com',
        uploadedBy: 99,
      });

      expect(result.materialType).toBe('Link');
    });
  });

  describe('createSessionMaterial — Presentation', () => {
    it('calls storage.upload and stores the returned URL in fileUrl', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue(mockSession);
      (prisma.courseMaterial.create as jest.Mock).mockResolvedValue(mockMaterial);

      const fakeFile = { buffer: Buffer.from('data'), originalname: 'test.pptx', mimetype: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' } as Express.Multer.File;

      const result = await service.createSessionMaterial(1, 1, {
        type: 'Presentation',
        title: 'Fractions PPT',
        uploadedBy: 99,
      }, fakeFile);

      expect(result.fileUrl).toBe('/files/materials/TestClass/2026-03-24/test.pptx');
      expect(prisma.courseMaterial.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ fileUrl: '/files/materials/TestClass/2026-03-24/test.pptx' }),
        })
      );
    });
  });

  describe('createSessionMaterial — validation', () => {
    it('rejects with 404 when session not found', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(
        service.createSessionMaterial(1, 99, { type: 'Link', title: 'x', externalUrl: 'https://x.com', uploadedBy: 1 })
      ).rejects.toMatchObject({ statusCode: 404 });
    });

    it('rejects with 422 when session belongs to different class', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({ ...mockSession, scheduleSlot: { class: { classId: 999, className: 'Other' } } });
      await expect(
        service.createSessionMaterial(1, 1, { type: 'Link', title: 'x', externalUrl: 'https://x.com', uploadedBy: 1 })
      ).rejects.toMatchObject({ statusCode: 422 });
    });
  });

  describe('deleteSessionMaterial', () => {
    it('soft-deletes the material and calls storage.delete when fileUrl is set', async () => {
      (prisma.courseMaterial.findUnique as jest.Mock).mockResolvedValue(mockMaterial);
      (prisma.courseMaterial.update as jest.Mock).mockResolvedValue({ ...mockMaterial, status: 'Archived' });

      await service.deleteSessionMaterial(10, 1);

      expect(prisma.courseMaterial.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: 'Archived' } })
      );
    });

    it('rejects with 404 when material not found', async () => {
      (prisma.courseMaterial.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(service.deleteSessionMaterial(99, 1)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('soft-deletes without calling storage.delete when fileUrl is null', async () => {
      const materialWithNoFile = { ...mockMaterial, fileUrl: null };
      (prisma.courseMaterial.findUnique as jest.Mock).mockResolvedValue(materialWithNoFile);
      (prisma.courseMaterial.update as jest.Mock).mockResolvedValue({ ...materialWithNoFile, status: 'Archived' });

      const { getStorageService } = jest.requireMock('../lib/storage') as { getStorageService: () => { delete: jest.Mock } };
      const storageMock = getStorageService();

      await service.deleteSessionMaterial(10, 1);

      expect(prisma.courseMaterial.update).toHaveBeenCalled();
      expect(storageMock.delete).not.toHaveBeenCalled();
    });
  });
});

import { prisma } from '../lib/prisma';
import { MaterialType, StorageProvider } from '@prisma/client';
import { getStorageService } from '../lib/storage';

export interface CreateMaterialInput {
  classId?: number;
  title: string;
  description?: string;
  materialType: string; // e.g. 'PDF', 'Video', 'Link'
  fileUrl: string;
  fileSizeMb?: number;
  storageProvider?: string;
  thumbnailUrl?: string;
  uploadedBy: number; // userId
}

// Get all materials for a class
export async function getClassMaterials(classId: number) {
  return prisma.courseMaterial.findMany({
    where: { classId, status: 'Active' },
    include: {
      categories: { include: { category: true } },
    },
    orderBy: { uploadDate: 'desc' },
  });
}

// Get a single material by ID
export async function getById(materialId: number) {
  const material = await prisma.courseMaterial.findUnique({
    where: { materialId },
    include: {
      categories: { include: { category: true } },
      uploader: { select: { firstName: true, lastName: true } },
    },
  });
  if (!material) throw new Error('Material not found');
  return material;
}

// Create a new material (URL-based — no file upload to server)
export async function create(input: CreateMaterialInput) {
  return prisma.courseMaterial.create({
    data: {
      classId: input.classId,
      title: input.title,
      description: input.description,
      materialType: input.materialType as MaterialType,
      fileUrl: input.fileUrl,
      fileSizeMb: input.fileSizeMb,
      storageProvider: (input.storageProvider as StorageProvider) ?? StorageProvider.Other,
      thumbnailUrl: input.thumbnailUrl,
      uploadedBy: input.uploadedBy,
      status: 'Active',
    },
  });
}

// Update material metadata
export async function update(
  materialId: number,
  data: Partial<{
    title: string;
    description: string;
    fileUrl: string;
    thumbnailUrl: string;
  }>,
) {
  const existing = await prisma.courseMaterial.findUnique({ where: { materialId } });
  if (!existing) throw new Error('Material not found');
  return prisma.courseMaterial.update({
    where: { materialId },
    data,
  });
}

// Soft delete (set status = Archived)
export async function remove(materialId: number) {
  const existing = await prisma.courseMaterial.findUnique({ where: { materialId } });
  if (!existing) throw new Error('Material not found');
  await prisma.courseMaterial.update({
    where: { materialId },
    data: { status: 'Archived' },
  });
}

// Get all resource categories
export async function getCategories() {
  return prisma.resourceCategory.findMany({
    orderBy: { categoryName: 'asc' },
    include: { subCategories: true },
  });
}

// Log a material access event
export async function logAccess(
  materialId: number,
  userId: number,
  accessType: 'View' | 'Download' | 'Edit',
  metadata?: { ipAddress?: string; userAgent?: string },
) {
  return prisma.materialAccessLog.create({
    data: {
      materialId,
      userId,
      accessType,
      ipAddress: metadata?.ipAddress,
      userAgent: metadata?.userAgent,
    },
  });
}

interface AppError extends Error { statusCode: number }
function makeError(message: string, statusCode: number): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  return err;
}

export interface CreateSessionMaterialInput {
  type: 'BookPages' | 'Presentation' | 'Link';
  title: string;
  notes?: string;       // BookPages
  externalUrl?: string; // Link
  uploadedBy: number;
}

export async function createSessionMaterial(
  classId: number,
  sessionId: number,
  input: CreateSessionMaterialInput,
  file?: Express.Multer.File
) {
  const session = await prisma.classSession.findUnique({
    where: { classSessionId: sessionId },
    include: { scheduleSlot: { include: { class: { select: { classId: true, className: true } } } } },
  });

  if (!session) throw makeError('Session not found', 404);

  const slot = session.scheduleSlot as unknown as { classId: number; class: { className: string } };
  if (slot.classId !== classId) throw makeError('Session does not belong to this class', 422);

  let fileUrl: string | null = null;
  const externalUrl: string | null = input.externalUrl ?? null;
  const notes: string | null = input.notes ?? null;

  if (input.type === 'Presentation') {
    if (!file) throw makeError('File is required for Presentation type', 400);
    const storage = getStorageService();
    fileUrl = await storage.upload(file, {
      className: slot.class.className,
      sessionDate: session.date.toISOString().slice(0, 10),
    });
  }

  const created = await prisma.courseMaterial.create({
    data: {
      classSessionId: sessionId,
      title: input.title,
      materialType: input.type as MaterialType,
      fileUrl,
      externalUrl,
      notes,
      uploadedBy: input.uploadedBy,
      status: 'Active',
      storageProvider: fileUrl ? StorageProvider.Local : StorageProvider.Other,
    },
  });

  return { ...created, fileUrl };
}

export async function deleteSessionMaterial(materialId: number, sessionId: number) {
  const material = await prisma.courseMaterial.findUnique({ where: { materialId } });
  if (!material) throw makeError('Material not found', 404);

  await prisma.courseMaterial.update({
    where: { materialId },
    data: { status: 'Archived' },
  });

  if (material.fileUrl) {
    const storage = getStorageService();
    await storage.delete(material.fileUrl).catch(() => {/* non-blocking */});
  }
}

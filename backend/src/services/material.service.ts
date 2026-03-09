import { prisma } from '../lib/prisma';
import { MaterialType, StorageProvider } from '@prisma/client';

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

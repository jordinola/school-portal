import { prisma } from '../lib/prisma';
import { MaterialDeliveryStatus } from '@prisma/client';

interface AppError extends Error { statusCode: number }
function makeError(message: string, statusCode: number): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  return err;
}

export async function listMaterials(classId: number) {
  return prisma.classMaterial.findMany({
    where: { classId },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
}

export async function createMaterial(classId: number, name: string) {
  const trimmed = name.trim();
  if (!trimmed) throw makeError('Material name cannot be empty', 400);
  if (trimmed.length > 300) throw makeError('Material name cannot exceed 300 characters', 400);
  return prisma.classMaterial.create({
    data: { classId, name: trimmed },
  });
}

export async function deleteMaterial(materialId: number, classId: number) {
  const existing = await prisma.classMaterial.findUnique({ where: { classMaterialId: materialId } });
  if (!existing) throw makeError('Material not found', 404);
  if (existing.classId !== classId) throw makeError('Material does not belong to this class', 403);
  await prisma.classMaterial.delete({ where: { classMaterialId: materialId } });
}

export async function getDeliveryGrid(classId: number) {
  const [materials, enrollments] = await Promise.all([
    listMaterials(classId),
    prisma.enrollment.findMany({
      where: { classId, status: 'Enrolled' },
      include: { student: { include: { user: { select: { firstName: true, lastName: true } } } } },
      orderBy: { student: { user: { lastName: 'asc' } } },
    }),
  ]);

  const deliveries = await prisma.studentMaterialDelivery.findMany({
    where: { classMaterialId: { in: materials.map((m) => m.classMaterialId) } },
  });

  const deliveryMap = new Map<string, MaterialDeliveryStatus>();
  for (const d of deliveries) {
    deliveryMap.set(`${d.classMaterialId}:${d.enrollmentId}`, d.status);
  }

  const rows = enrollments.map((e) => ({
    enrollmentId: e.enrollmentId,
    studentName: `${e.student.user.firstName} ${e.student.user.lastName}`,
    statuses: Object.fromEntries(
      materials.map((m) => [m.classMaterialId, deliveryMap.get(`${m.classMaterialId}:${e.enrollmentId}`) ?? 'Pending'])
    ) as Record<number, MaterialDeliveryStatus>,
  }));

  return { materials, rows };
}

export async function bulkUpsertDeliveries(
  classId: number,
  updates: Array<{ classMaterialId: number; enrollmentId: number; status: string }>,
  updatedBy: number
) {
  const [validMaterials, validEnrollments] = await Promise.all([
    prisma.classMaterial.findMany({ where: { classId }, select: { classMaterialId: true } }),
    prisma.enrollment.findMany({ where: { classId, status: 'Enrolled' }, select: { enrollmentId: true } }),
  ]);

  const validMaterialIds = new Set(validMaterials.map((m) => m.classMaterialId));
  const validEnrollmentIds = new Set(validEnrollments.map((e) => e.enrollmentId));

  const safeUpdates = updates.filter(
    (u) => validMaterialIds.has(u.classMaterialId) && validEnrollmentIds.has(u.enrollmentId)
  );

  await prisma.$transaction(
    safeUpdates.map((u) =>
      prisma.studentMaterialDelivery.upsert({
        where: { classMaterialId_enrollmentId: { classMaterialId: u.classMaterialId, enrollmentId: u.enrollmentId } },
        create: {
          classMaterialId: u.classMaterialId,
          enrollmentId: u.enrollmentId,
          status: u.status as MaterialDeliveryStatus,
          updatedBy,
        },
        update: {
          status: u.status as MaterialDeliveryStatus,
          updatedBy,
        },
      })
    )
  );

  return { updated: safeUpdates.length };
}

export async function getMyStatus(classId: number, userId: number) {
  const enrollment = await prisma.enrollment.findFirst({
    where: { student: { userId }, classId },
    select: { enrollmentId: true },
  });
  if (!enrollment) throw makeError('You are not enrolled in this class', 403);

  const materials = await listMaterials(classId);
  const deliveries = await prisma.studentMaterialDelivery.findMany({
    where: {
      enrollmentId: enrollment.enrollmentId,
      classMaterialId: { in: materials.map((m) => m.classMaterialId) },
    },
  });

  const deliveryMap = new Map(deliveries.map((d) => [d.classMaterialId, d.status]));

  return materials.map((m) => ({
    classMaterialId: m.classMaterialId,
    materialName: m.name,
    status: (deliveryMap.get(m.classMaterialId) ?? 'Pending') as MaterialDeliveryStatus,
  }));
}

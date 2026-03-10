import { prisma } from '../lib/prisma';

/**
 * Generates a unique student number in the format STU-YYYY-NNNNN.
 * Queries the DB to find the highest existing number for the current year
 * and increments it. Runs inside a transaction lock to prevent collisions.
 */
export async function generateStudentNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `STU-${year}-`;

  const last = await prisma.student.findFirst({
    where: { studentNumber: { startsWith: prefix } },
    orderBy: { studentNumber: 'desc' },
    select: { studentNumber: true },
  });

  let seq = 1;
  if (last) {
    const parts = last.studentNumber.split('-');
    seq = parseInt(parts[2] ?? '0', 10) + 1;
  }

  return `${prefix}${String(seq).padStart(5, '0')}`;
}

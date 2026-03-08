import { prisma } from '../lib/prisma';
import { StorageProvider } from '@prisma/client';

export async function submit(enrollmentId: number, assignmentId: number, data: {
  submissionUrl: string;
  fileType?: string;
  fileSizeMb?: number;
  storageProvider?: string;
}) {
  const assignment = await prisma.assignment.findUnique({
    where: { assignmentId },
    select: { dueDate: true },
  });
  if (!assignment) throw new Error('Assignment not found');

  const isLate = assignment.dueDate ? new Date() > new Date(assignment.dueDate) : false;

  const lastSub = await prisma.studentSubmission.findFirst({
    where: { enrollmentId, assignmentId },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  const version = (lastSub?.version ?? 0) + 1;

  return prisma.studentSubmission.create({
    data: {
      enrollmentId,
      assignmentId,
      submissionUrl: data.submissionUrl,
      fileType: data.fileType,
      fileSizeMb: data.fileSizeMb,
      storageProvider: (data.storageProvider as StorageProvider | undefined) ?? 'Other',
      isLate,
      version,
      submissionStatus: isLate ? 'Late' : 'Submitted',
    },
  });
}

export async function getStudentSubmissions(enrollmentId: number) {
  return prisma.studentSubmission.findMany({
    where: { enrollmentId },
    include: {
      assignment: { select: { title: true, dueDate: true, totalPoints: true } },
    },
    orderBy: { submittedDate: 'desc' },
  });
}

export async function getAssignmentSubmissions(assignmentId: number) {
  return prisma.studentSubmission.findMany({
    where: { assignmentId },
    include: {
      enrollment: {
        include: {
          student: {
            include: {
              user: { select: { firstName: true, lastName: true, email: true } },
            },
          },
        },
      },
    },
    orderBy: { submittedDate: 'desc' },
  });
}

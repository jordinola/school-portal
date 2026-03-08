import { prisma } from '../lib/prisma';
import { AcademicYearStatus } from '@prisma/client';

export interface CreateAcademicYearInput {
  yearName: string;
  startDate: string;
  endDate: string;
  isCurrent?: boolean;
  status?: AcademicYearStatus;
}

export interface UpdateAcademicYearInput {
  yearName?: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
  status?: AcademicYearStatus;
}

export async function findAll() {
  return prisma.academicYear.findMany({
    include: { terms: true },
    orderBy: { startDate: 'desc' },
  });
}

export async function findCurrent() {
  return prisma.academicYear.findFirst({
    where: { isCurrent: true },
    include: { terms: true },
  });
}

export async function create(data: CreateAcademicYearInput) {
  return prisma.academicYear.create({
    data: {
      yearName: data.yearName,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      isCurrent: data.isCurrent,
      status: data.status,
    },
    include: { terms: true },
  });
}

export async function update(id: number, data: UpdateAcademicYearInput) {
  return prisma.academicYear.update({
    where: { academicYearId: id },
    data: {
      yearName: data.yearName,
      startDate: data.startDate ? new Date(data.startDate) : undefined,
      endDate: data.endDate ? new Date(data.endDate) : undefined,
      isCurrent: data.isCurrent,
      status: data.status,
    },
    include: { terms: true },
  });
}

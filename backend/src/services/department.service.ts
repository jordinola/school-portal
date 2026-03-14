import { prisma } from '../lib/prisma';

export interface CreateDepartmentInput {
  departmentName: string;
  departmentHead?: number;
  description?: string;
  budget?: number;
  schoolLevelId?: number;
}

export interface UpdateDepartmentInput {
  departmentName?: string;
  departmentHead?: number;
  description?: string;
  budget?: number;
  schoolLevelId?: number;
}

const departmentInclude = {
  head: {
    include: {
      user: {
        select: {
          userId: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    },
  },
  schoolLevel: true,
} as const;

export async function findAll() {
  return prisma.department.findMany({ include: departmentInclude });
}

export async function findById(id: number) {
  const department = await prisma.department.findUnique({
    where: { departmentId: id },
    include: departmentInclude,
  });
  return department;
}

export async function create(data: CreateDepartmentInput) {
  return prisma.department.create({
    data: {
      departmentName: data.departmentName,
      departmentHead: data.departmentHead,
      description: data.description,
      budget: data.budget,
      schoolLevelId: data.schoolLevelId ?? null,
    },
    include: departmentInclude,
  });
}

export async function update(id: number, data: UpdateDepartmentInput) {
  return prisma.department.update({
    where: { departmentId: id },
    data: {
      departmentName: data.departmentName,
      departmentHead: data.departmentHead,
      description: data.description,
      budget: data.budget,
      schoolLevelId: data.schoolLevelId ?? null,
    },
    include: departmentInclude,
  });
}

export async function remove(id: number) {
  return prisma.department.delete({ where: { departmentId: id } });
}

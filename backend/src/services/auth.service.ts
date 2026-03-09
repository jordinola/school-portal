import { prisma } from '../lib/prisma';
import { hashPassword, comparePassword } from '../utils/hash';
import { signToken } from '../utils/jwt';

export interface RegisterInput {
  username: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: string;
  phoneNumber?: string;
}

export interface LoginInput {
  username: string;
  password: string;
}

export async function registerUser(input: RegisterInput) {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ username: input.username }, { email: input.email }] },
  });
  if (existing) {
    throw new Error('Username or email already exists');
  }

  // Normalise to title-case so 'administrator' matches the seeded value 'Administrator'
  const normalisedRole = input.role.charAt(0).toUpperCase() + input.role.slice(1).toLowerCase();
  const role = await prisma.role.findUnique({ where: { roleName: normalisedRole } });
  if (!role) {
    throw new Error(`Role '${input.role}' not found`);
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      username: input.username,
      email: input.email,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      phoneNumber: input.phoneNumber,
      roles: {
        create: [{ roleId: role.roleId }],
      },
    },
    include: { roles: { include: { role: true } } },
  });

  const roles = user.roles.map((ur) => ur.role.roleName);
  const token = signToken({ userId: user.userId, roles });

  return {
    token,
    user: {
      id: user.userId,
      username: user.username,
      email: user.email,
      name: `${user.firstName} ${user.lastName}`,
      roles,
    },
  };
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { username: input.username },
    include: { roles: { include: { role: true } } },
  });

  if (!user || user.status !== 'Active') {
    throw new Error('Invalid credentials');
  }

  const valid = await comparePassword(input.password, user.passwordHash);
  if (!valid) {
    throw new Error('Invalid credentials');
  }

  const roles = user.roles.map((ur) => ur.role.roleName);
  const token = signToken({ userId: user.userId, roles });

  return {
    token,
    user: {
      id: user.userId,
      username: user.username,
      email: user.email,
      name: `${user.firstName} ${user.lastName}`,
      roles,
    },
  };
}

export async function getCurrentUser(userId: number) {
  const user = await prisma.user.findUnique({
    where: { userId },
    select: {
      userId: true,
      username: true,
      email: true,
      firstName: true,
      lastName: true,
      phoneNumber: true,
      dateOfBirth: true,
      gender: true,
      address: true,
      city: true,
      state: true,
      postalCode: true,
      country: true,
      profilePictureUrl: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      roles: {
        select: {
          role: {
            select: {
              roleName: true,
            },
          },
        },
      },
    },
  });

  if (!user) {
    throw new Error('User not found');
  }

  return {
    ...user,
    roles: user.roles.map((ur) => ur.role.roleName),
  };
}

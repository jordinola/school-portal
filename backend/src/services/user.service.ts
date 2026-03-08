import { prisma } from '../lib/prisma';
import { comparePassword, hashPassword } from '../utils/hash';

export async function getUserProfile(userId: number) {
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
      roles: {
        select: {
          role: {
            select: { roleName: true },
          },
        },
      },
    },
  });

  if (!user) throw new Error('User not found');

  return { ...user, roles: user.roles.map((ur) => ur.role.roleName) };
}

export interface UpdateProfileInput {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export async function updateUserProfile(userId: number, data: UpdateProfileInput) {
  const user = await prisma.user.update({
    where: { userId },
    data: {
      firstName: data.firstName,
      lastName: data.lastName,
      phoneNumber: data.phoneNumber,
      address: data.address,
      city: data.city,
      state: data.state,
      postalCode: data.postalCode,
      country: data.country,
    },
    select: {
      userId: true,
      username: true,
      email: true,
      firstName: true,
      lastName: true,
      phoneNumber: true,
      address: true,
      city: true,
      state: true,
      postalCode: true,
      country: true,
      profilePictureUrl: true,
    },
  });

  return user;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export async function changePassword(userId: number, data: ChangePasswordInput) {
  const user = await prisma.user.findUnique({
    where: { userId },
    select: { passwordHash: true },
  });

  if (!user) throw new Error('User not found');

  const valid = await comparePassword(data.currentPassword, user.passwordHash);
  if (!valid) throw new Error('Current password is incorrect');

  const newHash = await hashPassword(data.newPassword);
  await prisma.user.update({ where: { userId }, data: { passwordHash: newHash } });
}

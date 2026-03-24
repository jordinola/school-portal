import { z } from 'zod';

export const emergencyContactSchema = z.object({
  fullName: z.string().min(2).max(100),
  relationship: z.string().min(1).max(50),
  phone: z.string().regex(/^\+?[\d\s\-().]{7,20}$/, 'Invalid phone number'),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().max(500).optional(),
  isPrimary: z.boolean().default(false),
});

export const medicationSchema = z.object({
  name: z.string().min(1).max(100),
  dosage: z.string().min(1).max(100),
  frequency: z.string().min(1).max(100),
});

export const createStudentSchema = z.object({
  // --- Personal ---
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
  email: z.string().email(),
  phoneNumber: z
    .string()
    .regex(/^\+?[\d\s\-().]{7,20}$/)
    .optional()
    .or(z.literal('')),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be ISO date YYYY-MM-DD'),
  gender: z.enum(['Male', 'Female', 'Other']).optional(),
  address: z.string().max(500).optional(),
  city: z.string().max(50).optional(),
  state: z.string().max(50).optional(),
  postalCode: z.string().max(10).optional(),
  country: z.string().max(50).optional(),
  nationality: z.string().max(50).optional(),
  profilePictureUrl: z.string().url().optional().or(z.literal('')),

  // --- Academic ---
  studentNumber: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(1).max(20).optional()), // omit for auto-generation
  enrollmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  currentGradeLevel: z.string().max(10).optional(), // omit for auto-calculation
  section: z.string().max(10).optional(),
  status: z
    .enum(['Active', 'Inactive', 'Graduated', 'Transferred', 'Dropped', 'Suspended'])
    .default('Active'),
  academicYearId: z.number().int().positive().optional(),

  // --- Emergency Contacts (minimum 1 required) ---
  emergencyContacts: z
    .array(emergencyContactSchema)
    .min(1, 'At least one emergency contact is required'),

  // --- Health ---
  bloodType: z
    .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])
    .optional()
    .or(z.literal('')),
  allergies: z.string().max(1000).optional(),
  medicalConditions: z.string().max(1000).optional(),
  medications: z.array(medicationSchema).optional().default([]),
  doctorName: z.string().max(100).optional(),
  doctorPhone: z.string().max(20).optional(),
  insuranceProvider: z.string().max(100).optional(),
  insurancePolicyNumber: z.string().max(50).optional(),
  activityRestrictions: z.string().max(1000).optional(),
});

export type CreateStudentInput = z.infer<typeof createStudentSchema>;

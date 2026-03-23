export interface StudentUser {
  userId: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  profilePictureUrl?: string;
  status: string;
}

export interface StudentParent {
  parentId: number;
  relationship: string;
  user: {
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber?: string;
  };
}

export interface StudentEnrollment {
  enrollmentId: number;
  status: string;
  enrollmentDate: string;
  class: {
    classId: number;
    className: string;
    course: { courseId: number; courseName: string; courseCode: string };
    academicYear: { yearName: string; isCurrent?: boolean };
    teacher?: { user: { firstName: string; lastName: string } };
  };
}

export interface EmergencyContact {
  contactId: number;
  fullName: string;
  relationship: string;
  phone: string;
  email?: string;
  address?: string;
  isPrimary: boolean;
}

export interface MedicationInput {
  name: string;
  dosage: string;
  frequency: string;
}

export interface StudentHealth {
  healthId: number;
  bloodType?: string;
  allergies?: string;
  medicalConditions?: string;
  medications?: MedicationInput[];
  doctorName?: string;
  doctorPhone?: string;
  insuranceProvider?: string;
  insurancePolicyNumber?: string;
  activityRestrictions?: string;
}

export interface Student {
  studentId: number;
  studentNumber: string;
  currentGradeLevel?: string;
  section?: string;
  status: 'Active' | 'Inactive' | 'Graduated' | 'Transferred' | 'Dropped' | 'Suspended';
  enrollmentDate: string;
  bloodGroup?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelationship?: string;
  medicalConditions?: string;
  allergies?: string;
  createdBy?: number;
  academicYearId?: number;
  user: StudentUser;
  parents?: StudentParent[];
  enrollments?: StudentEnrollment[];
  emergencyContacts?: EmergencyContact[];
  health?: StudentHealth;
}

export interface ReportCard {
  enrollmentId: number;
  status: string;
  finalPercentage: number | null;
  letterGrade: string | null;
  gradeCount: number;
  class: {
    className: string;
    course: { courseName: string; courseCode: string };
    academicYear: { yearName: string };
  };
}

export interface StudentsApiResponse {
  data: Student[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

// ============================================================================
// Create Student types
// ============================================================================

export interface EmergencyContactInput {
  fullName: string;
  relationship: string;
  phone: string;
  email?: string;
  address?: string;
  isPrimary?: boolean;
}

export interface CreateStudentPayload {
  // Personal
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  dateOfBirth: string; // ISO YYYY-MM-DD
  gender?: 'Male' | 'Female' | 'Other';
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  nationality?: string;
  profilePictureUrl?: string;

  // Academic
  studentNumber?: string; // omit to auto-generate
  enrollmentDate: string; // ISO YYYY-MM-DD
  currentGradeLevel?: string; // omit to auto-calculate
  section?: string;
  status: 'Active' | 'Inactive' | 'Graduated' | 'Transferred' | 'Dropped' | 'Suspended';
  academicYearId?: number;

  // Emergency contacts (min 1)
  emergencyContacts: EmergencyContactInput[];

  // Health
  bloodType?: string;
  allergies?: string;
  medicalConditions?: string;
  medications?: MedicationInput[];
  doctorName?: string;
  doctorPhone?: string;
  insuranceProvider?: string;
  insurancePolicyNumber?: string;
  activityRestrictions?: string;
}

export interface AddStudentResponse {
  student: Student;
  user: {
    userId: number;
    username: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  tempPassword: string; // display once, never store
}

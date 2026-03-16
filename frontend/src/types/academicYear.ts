// Used by GET /api/academic-years (list) — includes _count.terms, not full terms array
export interface AcademicYear {
  academicYearId: number;
  yearName: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  status: 'Active' | 'Completed' | 'Planned';
  _count: { terms: number };
}

// Used by GET /api/academic-years/:id (detail) — includes full terms array
// Omits _count because the detail endpoint returns terms[], not a count
export interface AcademicYearDetail extends Omit<AcademicYear, '_count'> {
  terms: Term[];
}

// GET /api/academic-years/current returns the same shape as AcademicYearDetail
// Do NOT use AcademicYear list type for /current responses
export type AcademicYearCurrent = AcademicYearDetail;

export interface Term {
  termId: number;
  academicYearId: number;
  termName: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export interface CreateAcademicYearForm {
  yearName: string;
  startDate: string;
  endDate: string;
}

export interface CreateTermForm {
  termName: string;
  startDate: string;
  endDate: string;
}

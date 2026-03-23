// frontend/src/types/gradeLevel.ts

export interface GradeLevelSchoolLevel {
  schoolLevelId: number;
  name: string;
  type: string;
  recessStartTime: string | null;
  recessEndTime: string | null;
  recess2StartTime: string | null;
  recess2EndTime: string | null;
}

export interface GradeLevel {
  gradeLevelId: number;
  levelNumber: number;
  levelName: string;
  schoolLevel: GradeLevelSchoolLevel;
  _count: { sections: number };
}

export interface GradeLevelSection {
  sectionId: number;
  sectionName: string;
  tutor: { teacherId: number; user: { firstName: string; lastName: string } } | null;
  _count: { studentHistories: number };
}

export interface GradeLevelDetail {
  gradeLevelId: number;
  levelNumber: number;
  levelName: string;
  schoolLevel: GradeLevelSchoolLevel;
  sections: GradeLevelSection[];
}

export interface SectionStudent {
  historyId: number;
  studentId: number;
  student: {
    studentId: number;
    studentNumber: string;
    status: string;
    user: { firstName: string; lastName: string };
  };
}

export interface EligibleStudent {
  studentId: number;
  studentNumber: string;
  status: string;
  user: { firstName: string; lastName: string };
}

export interface AcademicYear {
  academicYearId: number;
  yearName: string;
  isCurrent: boolean;
  status: 'Active' | 'Completed' | 'Planned';
}

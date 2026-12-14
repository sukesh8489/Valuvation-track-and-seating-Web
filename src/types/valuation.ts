/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CollegeCode = 'JEC' | 'JSEC' | 'JCET' | 'JIT' | string;

export interface CollegeInfo {
  code: CollegeCode;
  name: string;
  fullName: string;
  color: string;
  icon?: string;
}

export type ValuationStatus = 'Completed' | 'In-Progress' | 'Pending' | 'Verification';

export interface FacultyValuationRecord {
  id: string;
  collegeCode: CollegeCode;
  sNo: number;
  dept: string;
  facultyName: string;
  facultyEmail?: string;
  subjectCodes: string[];
  paperIssued: number;
  paperCorrected: number;
  timeIn: string;
  timeOut: string;
  remarks: string;
  status: ValuationStatus;
  date: string; // YYYY-MM-DD
  updatedAt?: string;
}

export interface ExaminerAttendance {
  collegeCode: CollegeCode;
  totalAssigned: number;
  present: number;
  absent: number;
  remarks: string;
}

export interface DailyValuationDay {
  date: string; // YYYY-MM-DD
  dateFormatted: string; // e.g. "20.08.2026"
  tabLabel: string; // e.g. "20.8.26"
  examTitle: string;
  category: string;
  records: FacultyValuationRecord[];
  attendance: ExaminerAttendance[];
  previousCumulativeTotal: number;
  campOfficer: string;
  director: string;
  academicNote: string;
}

export type UserRole = 'Camp Officer' | 'Director (Acad)' | 'Faculty Evaluator' | 'Dept Coordinator' | 'Super Admin';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: UserRole;
  collegeCode: CollegeCode;
  dept?: string;
  isAdmin?: boolean;
}

export interface CatalogSubject {
  id: string;
  code: string;
  name: string;
  dept: string;
  collegeCode: CollegeCode;
}

export interface CatalogStaff {
  id: string;
  name: string;
  dept: string;
  collegeCode: CollegeCode;
  email?: string;
  designation?: string;
}

export interface CatalogDepartment {
  id: string;
  code: string;
  name: string;
  collegeCode: CollegeCode;
}

export interface CatalogState {
  subjects: CatalogSubject[];
  staff: CatalogStaff[];
  departments: CatalogDepartment[];
}

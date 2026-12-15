/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CatalogState, ExaminerAttendance, FacultyValuationRecord } from '../types/valuation';
import { getSubjectFullName } from './subjectLookup';

export interface CollegeSubtotal {
  collegeCode: string;
  facultyCount: number;
  totalIssued: number;
  totalCorrected: number;
  totalPending: number;
  completionRate: number;
}

export interface DayOverallSummary {
  totalIssuedToday: number;
  totalCorrectedToday: number;
  totalPendingToday: number;
  completionPercentage: number;
  previousCumulative: number;
  totalCumulative: number;
  examinersPresent: number;
  examinersTotal: number;
  examinersAbsent: number;
}

/**
 * Calculates subtotals for a specific college's records
 */
export function calculateCollegeSubtotal(
  records: FacultyValuationRecord[],
  collegeCode: string
): CollegeSubtotal {
  const collegeRecords = records.filter(
    (r) => r.collegeCode.toUpperCase() === collegeCode.toUpperCase()
  );

  const totalIssued = collegeRecords.reduce((acc, r) => acc + (Number(r.paperIssued) || 0), 0);
  const totalCorrected = collegeRecords.reduce((acc, r) => acc + (Number(r.paperCorrected) || 0), 0);
  const totalPending = Math.max(0, totalIssued - totalCorrected);
  const completionRate = totalIssued > 0 ? Math.round((totalCorrected / totalIssued) * 100) : 0;

  return {
    collegeCode,
    facultyCount: collegeRecords.length,
    totalIssued,
    totalCorrected,
    totalPending,
    completionRate,
  };
}

/**
 * Calculates the overall summary across all colleges for a given day
 */
export function calculateDayOverallSummary(
  records: FacultyValuationRecord[],
  attendance: ExaminerAttendance[],
  previousCumulative = 0
): DayOverallSummary {
  const totalIssuedToday = records.reduce((acc, r) => acc + (Number(r.paperIssued) || 0), 0);
  const totalCorrectedToday = records.reduce((acc, r) => acc + (Number(r.paperCorrected) || 0), 0);
  const totalPendingToday = Math.max(0, totalIssuedToday - totalCorrectedToday);
  const completionPercentage =
    totalIssuedToday > 0 ? Math.round((totalCorrectedToday / totalIssuedToday) * 100) : 0;

  const totalCumulative = previousCumulative + totalCorrectedToday;

  const examinersTotal = attendance.reduce((acc, a) => acc + (Number(a.totalAssigned) || 0), 0);
  const examinersPresent = attendance.reduce((acc, a) => acc + (Number(a.present) || 0), 0);
  const examinersAbsent = attendance.reduce((acc, a) => acc + (Number(a.absent) || 0), 0);

  return {
    totalIssuedToday,
    totalCorrectedToday,
    totalPendingToday,
    completionPercentage,
    previousCumulative,
    totalCumulative,
    examinersPresent,
    examinersTotal,
    examinersAbsent,
  };
}

/**
 * Formats a subject code string or array cleanly
 */
export function formatSubjectCodes(codes: string[] | string): string {
  if (Array.isArray(codes)) {
    return codes.filter(Boolean).join(', ');
  }
  return String(codes || '');
}

/**
 * Parses minutes from 12-hour time string like "9:05 AM" or "3:15 PM"
 */
export function parseTimeStringToMinutes(timeStr: string): number | null {
  if (!timeStr || !timeStr.trim()) return null;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const period = match[3] ? match[3].toUpperCase() : null;

  if (period === 'PM' && hours < 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;

  return hours * 60 + minutes;
}

/**
 * Estimates valuation speed in papers per hour based on time in & out
 */
export function calculateEvaluationSpeed(
  papersCorrected: number,
  timeIn: string,
  timeOut: string
): { durationHours: number; papersPerHour: number } {
  const inMinutes = parseTimeStringToMinutes(timeIn);
  const outMinutes = parseTimeStringToMinutes(timeOut);

  if (inMinutes === null || outMinutes === null || outMinutes <= inMinutes) {
    return { durationHours: 0, papersPerHour: 0 };
  }

  const durationHours = (outMinutes - inMinutes) / 60;
  const papersPerHour = durationHours > 0 ? Math.round((papersCorrected / durationHours) * 10) / 10 : 0;

  return { durationHours: Math.round(durationHours * 10) / 10, papersPerHour };
}

/**
 * Filters valuation records according to search term, college, and department
 */
export function filterValuationRecords(
  records: FacultyValuationRecord[],
  searchTerm: string,
  selectedCollege: string,
  selectedDept: string,
  catalog?: CatalogState
): FacultyValuationRecord[] {
  return records.filter((r) => {
    if (selectedCollege && selectedCollege !== 'ALL' && r.collegeCode !== selectedCollege) {
      return false;
    }
    if (selectedDept && selectedDept !== 'ALL' && r.dept.toUpperCase() !== selectedDept.toUpperCase()) {
      return false;
    }
    if (!searchTerm.trim()) return true;

    const term = searchTerm.toLowerCase();
    const nameMatch = r.facultyName.toLowerCase().includes(term);
    const deptMatch = r.dept.toLowerCase().includes(term);
    const subjectsMatch = r.subjectCodes.some((code) => {
      if (code.toLowerCase().includes(term)) return true;
      const fullName = getSubjectFullName(code, catalog);
      return fullName.toLowerCase().includes(term);
    });
    const remarksMatch = (r.remarks || '').toLowerCase().includes(term);

    return nameMatch || deptMatch || subjectsMatch || remarksMatch;
  });
}

export interface TrendDataPoint {
  date: string;
  tabLabel: string;
  dateFormatted: string;
  dailyCorrected: number;
  dailyIssued: number;
  cumulativeCorrected: number;
  jecCorrected: number;
  jsecCorrected: number;
  jcetCorrected: number;
  jitCorrected: number;
  completionRate: number;
}

/**
 * Computes sorted daily trend data points for Recharts line chart
 */
export function calculateDailyTrendData(days: Array<{
  date: string;
  tabLabel: string;
  dateFormatted: string;
  records: FacultyValuationRecord[];
  previousCumulativeTotal: number;
}>): TrendDataPoint[] {
  // Sort days chronologically
  const sortedDays = [...days].sort((a, b) => a.date.localeCompare(b.date));

  return sortedDays.map((day) => {
    const dailyIssued = day.records.reduce((acc, r) => acc + (Number(r.paperIssued) || 0), 0);
    const dailyCorrected = day.records.reduce((acc, r) => acc + (Number(r.paperCorrected) || 0), 0);
    const cumulativeCorrected = (Number(day.previousCumulativeTotal) || 0) + dailyCorrected;

    const jecCorrected = day.records
      .filter((r) => r.collegeCode === 'JEC')
      .reduce((acc, r) => acc + (Number(r.paperCorrected) || 0), 0);

    const jsecCorrected = day.records
      .filter((r) => r.collegeCode === 'JSEC')
      .reduce((acc, r) => acc + (Number(r.paperCorrected) || 0), 0);

    const jcetCorrected = day.records
      .filter((r) => r.collegeCode === 'JCET')
      .reduce((acc, r) => acc + (Number(r.paperCorrected) || 0), 0);

    const jitCorrected = day.records
      .filter((r) => r.collegeCode === 'JIT')
      .reduce((acc, r) => acc + (Number(r.paperCorrected) || 0), 0);

    const completionRate = dailyIssued > 0 ? Math.round((dailyCorrected / dailyIssued) * 100) : 0;

    return {
      date: day.date,
      tabLabel: day.tabLabel,
      dateFormatted: day.dateFormatted,
      dailyCorrected,
      dailyIssued,
      cumulativeCorrected,
      jecCorrected,
      jsecCorrected,
      jcetCorrected,
      jitCorrected,
      completionRate,
    };
  });
}


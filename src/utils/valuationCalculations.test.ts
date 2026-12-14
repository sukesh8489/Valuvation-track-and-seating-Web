/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCollegeSubtotal,
  calculateDayOverallSummary,
  calculateEvaluationSpeed,
  filterValuationRecords,
  formatSubjectCodes,
  parseTimeStringToMinutes,
  calculateDailyTrendData,
} from './valuationCalculations';
import { ExaminerAttendance, FacultyValuationRecord } from '../types/valuation';

const mockRecords: FacultyValuationRecord[] = [
  {
    id: 'jec-1',
    collegeCode: 'JEC',
    sNo: 1,
    dept: 'AERO',
    facultyName: 'T.RADHA KRISHNAN',
    subjectCodes: ['OAE351-AM'],
    paperIssued: 95,
    paperCorrected: 95,
    timeIn: '9:05 AM',
    timeOut: '3:15 PM',
    remarks: '',
    status: 'Completed',
    date: '2026-08-20',
  },
  {
    id: 'jec-2',
    collegeCode: 'JEC',
    sNo: 2,
    dept: 'MCA',
    facultyName: 'S.MERLIN REENA',
    subjectCodes: ['CS25C11-OS'],
    paperIssued: 25,
    paperCorrected: 25,
    timeIn: '10:00 AM',
    timeOut: '11:00 AM',
    remarks: '',
    status: 'Completed',
    date: '2026-08-20',
  },
  {
    id: 'jsec-1',
    collegeCode: 'JSEC',
    sNo: 1,
    dept: 'BIOTECH',
    facultyName: 'Mrs. D.C. SUBHASHINI',
    subjectCodes: ['PY3702-BPPK', 'PY3012-BST'],
    paperIssued: 49,
    paperCorrected: 40,
    timeIn: '9:05 AM',
    timeOut: '1:00 PM',
    remarks: '9 remaining',
    status: 'In-Progress',
    date: '2026-08-20',
  },
];

const mockAttendance: ExaminerAttendance[] = [
  { collegeCode: 'JEC', totalAssigned: 12, present: 12, absent: 0, remarks: '' },
  { collegeCode: 'JSEC', totalAssigned: 6, present: 6, absent: 0, remarks: '' },
  { collegeCode: 'JCET', totalAssigned: 0, present: 0, absent: 0, remarks: 'NIL' },
  { collegeCode: 'JIT', totalAssigned: 2, present: 2, absent: 0, remarks: '' },
];

test('calculateCollegeSubtotal sums issued and corrected for specified college', () => {
  const jecSubtotal = calculateCollegeSubtotal(mockRecords, 'JEC');
  assert.equal(jecSubtotal.collegeCode, 'JEC');
  assert.equal(jecSubtotal.facultyCount, 2);
  assert.equal(jecSubtotal.totalIssued, 120);
  assert.equal(jecSubtotal.totalCorrected, 120);
  assert.equal(jecSubtotal.totalPending, 0);
  assert.equal(jecSubtotal.completionRate, 100);

  const jsecSubtotal = calculateCollegeSubtotal(mockRecords, 'JSEC');
  assert.equal(jsecSubtotal.totalIssued, 49);
  assert.equal(jsecSubtotal.totalCorrected, 40);
  assert.equal(jsecSubtotal.totalPending, 9);
  assert.equal(jsecSubtotal.completionRate, 82);
});

test('calculateDayOverallSummary computes grand totals and cumulative counts', () => {
  const previousCumulative = 2598;
  const summary = calculateDayOverallSummary(mockRecords, mockAttendance, previousCumulative);

  assert.equal(summary.totalIssuedToday, 169);
  assert.equal(summary.totalCorrectedToday, 160);
  assert.equal(summary.totalPendingToday, 9);
  assert.equal(summary.previousCumulative, 2598);
  assert.equal(summary.totalCumulative, 2598 + 160);
  assert.equal(summary.examinersTotal, 20);
  assert.equal(summary.examinersPresent, 20);
  assert.equal(summary.examinersAbsent, 0);
});

test('parseTimeStringToMinutes parses AM/PM timestamps', () => {
  assert.equal(parseTimeStringToMinutes('9:05 AM'), 9 * 60 + 5);
  assert.equal(parseTimeStringToMinutes('1:00 PM'), 13 * 60);
  assert.equal(parseTimeStringToMinutes('12:30 PM'), 12 * 60 + 30);
  assert.equal(parseTimeStringToMinutes('12:15 AM'), 15);
  assert.equal(parseTimeStringToMinutes(''), null);
});

test('calculateEvaluationSpeed computes papers per hour', () => {
  const speed = calculateEvaluationSpeed(50, '10:00 AM', '12:00 PM');
  assert.equal(speed.durationHours, 2);
  assert.equal(speed.papersPerHour, 25);
});

test('formatSubjectCodes formats array into clean comma separated string', () => {
  assert.equal(formatSubjectCodes(['EC3552', 'CS301']), 'EC3552, CS301');
  assert.equal(formatSubjectCodes('SINGLE-CODE'), 'SINGLE-CODE');
});

test('filterValuationRecords filters by college, department and query', () => {
  const jecOnly = filterValuationRecords(mockRecords, '', 'JEC', 'ALL');
  assert.equal(jecOnly.length, 2);

  const aeroOnly = filterValuationRecords(mockRecords, '', 'ALL', 'AERO');
  assert.equal(aeroOnly.length, 1);
  assert.equal(aeroOnly[0].facultyName, 'T.RADHA KRISHNAN');

  const queryMatch = filterValuationRecords(mockRecords, 'Subhashini', 'ALL', 'ALL');
  assert.equal(queryMatch.length, 1);
  assert.equal(queryMatch[0].collegeCode, 'JSEC');
});

test('calculateDailyTrendData formats points and aggregates cumulative counts', () => {
  const days = [
    {
      date: '2026-08-19',
      tabLabel: '19.8.26',
      dateFormatted: '19.08.2026',
      previousCumulativeTotal: 1720,
      records: [
        {
          id: '1',
          collegeCode: 'JEC',
          sNo: 1,
          dept: 'CSE',
          facultyName: 'Staff 1',
          subjectCodes: ['CS101'],
          paperIssued: 100,
          paperCorrected: 100,
          timeIn: '9:00 AM',
          timeOut: '4:00 PM',
          remarks: '',
          status: 'Completed' as const,
          date: '2026-08-19',
        },
      ],
    },
    {
      date: '2026-08-18',
      tabLabel: '18.8.26',
      dateFormatted: '18.08.2026',
      previousCumulativeTotal: 840,
      records: [
        {
          id: '2',
          collegeCode: 'JEC',
          sNo: 1,
          dept: 'CIVIL',
          facultyName: 'Staff 2',
          subjectCodes: ['CE101'],
          paperIssued: 80,
          paperCorrected: 80,
          timeIn: '9:00 AM',
          timeOut: '4:00 PM',
          remarks: '',
          status: 'Completed' as const,
          date: '2026-08-18',
        },
      ],
    },
  ];

  const trend = calculateDailyTrendData(days);
  // Verify chronological order: 18th then 19th
  assert.equal(trend.length, 2);
  assert.equal(trend[0].date, '2026-08-18');
  assert.equal(trend[0].dailyCorrected, 80);
  assert.equal(trend[0].cumulativeCorrected, 840 + 80);
  assert.equal(trend[1].date, '2026-08-19');
  assert.equal(trend[1].dailyCorrected, 100);
  assert.equal(trend[1].cumulativeCorrected, 1720 + 100);
});


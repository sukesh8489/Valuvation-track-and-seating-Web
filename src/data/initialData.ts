/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CollegeInfo, DailyValuationDay, UserProfile } from '../types/valuation';

export const COLLEGES: CollegeInfo[] = [
  {
    code: 'JEC',
    name: 'JEC',
    fullName: 'Jaya Engineering College',
    color: 'blue',
  },
  {
    code: 'JSEC',
    name: 'JSEC',
    fullName: 'Jaya Sakthi Engineering College',
    color: 'emerald',
  },
  {
    code: 'JCET',
    name: 'JCET',
    fullName: 'Jaya College of Engineering Technology',
    color: 'amber',
  },
  {
    code: 'JIT',
    name: 'JIT',
    fullName: 'Jaya Institution of Technology',
    color: 'purple',
  },
];

export const DEFAULT_USERS: UserProfile[] = [];

// Clean initial valuation day for college deployment (empty data ready for live entry)
const todayStr = new Date().toISOString().split('T')[0];
const todayParts = todayStr.split('-');
const d = todayParts[2];
const m = todayParts[1];
const y = todayParts[0];

export const INITIAL_VALUATION_DAYS: DailyValuationDay[] = [
  {
    date: todayStr,
    dateFormatted: `${d}.${m}.${y}`,
    tabLabel: `${d}.${parseInt(m, 10)}.${y.slice(2)}`,
    examTitle: 'CENTRAL VALUATION - FACULTY EVALUATION DETAILS',
    category: 'CENTRAL VALUATION',
    campOfficer: 'CAMP OFFICER CENTRAL VALUATION',
    director: 'DIRECTOR (ACAD)',
    academicNote: 'Allocated Staff according to their Academic Schedule to Avoid Absentees.',
    previousCumulativeTotal: 0,
    attendance: [
      { collegeCode: 'JEC', totalAssigned: 0, present: 0, absent: 0, remarks: 'Pending entry' },
      { collegeCode: 'JSEC', totalAssigned: 0, present: 0, absent: 0, remarks: 'Pending entry' },
      { collegeCode: 'JCET', totalAssigned: 0, present: 0, absent: 0, remarks: 'Pending entry' },
      { collegeCode: 'JIT', totalAssigned: 0, present: 0, absent: 0, remarks: 'Pending entry' },
    ],
    records: [],
  },
];

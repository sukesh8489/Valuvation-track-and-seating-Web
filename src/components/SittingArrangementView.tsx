/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  LayoutGrid,
  ArrowLeft,
  User,
  AlertCircle,
  ArrowRight,
  Plus,
  Edit2,
  Trash2,
  Layers,
  BookOpen,
  FileText,
  Download,
  CheckCircle2,
  Database,
  LogOut,
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSXStyle from 'xlsx-js-style';
const XLSX: typeof XLSXStyle =
  (XLSXStyle as unknown as { default?: typeof XLSXStyle }).default || XLSXStyle;
import { CollegeLogo } from './Logos/CollegeLogo';
import { fetchSeatingState, SeatingBackendState } from '../services/api';
import {
  signInWithGoogle,
  logoutFirebase,
  subscribeFirebaseAuth,
  subscribeSeatingFirestore,
  sanitizeFirestoreId,
  saveSeatingDeptToFirestore,
  saveSeatingDeptsBatchToFirestore,
  deleteSeatingDeptFromFirestore,
  saveSeatingStudentToFirestore,
  saveSeatingStudentsBatchToFirestore,
  deleteSeatingStudentFromFirestore,
  deleteSeatingStudentsBatchFromFirestore,
  saveSeatingAllocationToFirestore,
} from '../services/firebaseClient';

interface SittingArrangementViewProps {
  onBackToLogin: () => void;
  seatingAdminId?: string;
  onSeatingLogout?: () => void;
}

interface SeatingDepartment {
  id: string;
  code: string;
  name: string;
}

interface SeatingStudent {
  id: string;
  deptCode: string;
  semester: number;
  rollNumber: string;
  studentName?: string;
  passedOutYear?: string;
}

const PASSED_OUT_SEMESTER = 9;
const ALL_SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8, PASSED_OUT_SEMESTER] as const;
const PASSED_OUT_YEAR_PRESETS = ['2025', '2024', '2023', '2022', '2021', '2020'];

function formatSemesterLabel(sem: number): string {
  return sem === PASSED_OUT_SEMESTER ? 'Passed Out / Arrear' : `Sem ${sem}`;
}

function formatSemesterLong(sem: number): string {
  return sem === PASSED_OUT_SEMESTER ? 'Passed Out / Arrear' : `Semester ${sem}`;
}

interface RoomAllocationSeat {
  seatNo: number | string;
  rollNumber: string;
  deptCode?: string;
  semester?: number;
  deptCodeB?: string;
  semesterB?: number;
}

interface RoomAllocationResult {
  roomNo: string;
  capacity: number;
  branchSummary: string;
  invigilatorName?: string;
  seats: RoomAllocationSeat[];
}

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<void> | void;
}

const DEFAULT_DEPARTMENTS: SeatingDepartment[] = [
  { id: 'dept-1', code: 'CSE', name: 'Computer Science and Engineering' },
  { id: 'dept-2', code: 'BME', name: 'Biomedical Engineering' },
  { id: 'dept-3', code: 'PHARMA', name: 'Pharmaceutical Technology' },
  { id: 'dept-4', code: 'BIOTECH', name: 'Biotechnology' },
  { id: 'dept-5', code: 'MECH', name: 'Mechanical Engineering' },
  { id: 'dept-6', code: 'CSE CS', name: 'Cyber Security' },
  { id: 'dept-7', code: 'AI&DS', name: 'Artificial Intelligence and Data Science' },
  { id: 'dept-8', code: 'ECE', name: 'Electronics and Communication Engineering' },
  { id: 'dept-9', code: 'EEE', name: 'Electrical and Electronics Engineering' },
  { id: 'dept-10', code: 'CIVIL', name: 'Civil Engineering' },
];

const STANDARD_EXAM_TIMES = new Set([
  '10:00 AM TO 01:00 PM',
  '01:30 PM TO 04:30 PM',
  '10:30 AM TO 12:00 PM',
  '02:00 PM TO 03:30 PM',
]);

function getDefaultExamTime(type: string, session: 'FN' | 'AN'): string {
  if (isInternalExam(type)) {
    return session === 'FN' ? '10:30 AM TO 12:00 PM' : '02:00 PM TO 03:30 PM';
  }
  return session === 'FN' ? '10:00 AM TO 01:00 PM' : '01:30 PM TO 04:30 PM';
}

function isInternalExam(type: string): boolean {
  const t = (type || '').trim().toUpperCase();
  return t.includes('CAT') || t.includes('MODEL') || t.includes('LAB');
}

function getExamHeaderConfig(type: string, monthYear: string) {
  const t = (type || '').trim().toUpperCase();
  const isInternal = isInternalExam(t);
  const cleanMonthYear = (monthYear || '').trim();

  let title1 = '';
  let centreLabel = '';
  if (isInternal) {
    if (t === 'CAT-1') title1 = 'CONTINUOUS ASSESSMENT TEST - I';
    else if (t === 'CAT-2') title1 = 'CONTINUOUS ASSESSMENT TEST - II';
    else if (t === 'CAT-3') title1 = 'CONTINUOUS ASSESSMENT TEST - III';
    else if (t === 'MODEL-1') title1 = 'MODEL EXAMINATION - I';
    else if (t === 'MODEL-2') title1 = 'MODEL EXAMINATION - II';
    else if (t === 'MODEL-3') title1 = 'MODEL EXAMINATION - III';
    else if (t === 'LAB') title1 = 'PRACTICAL & LABORATORY EXAMINATIONS';
    else title1 = t.includes('EXAM') ? t : `${t} EXAMINATION`;

    if (cleanMonthYear) {
      title1 = `${title1}, ${cleanMonthYear}`;
    }
    centreLabel = 'COLLEGE : 1120 - JAYA SAKTHI ENGINEERING COLLEGE';
  } else {
    title1 = cleanMonthYear
      ? `ANNA UNIVERSITY THEORY EXAMINATIONS, ${cleanMonthYear}`
      : 'ANNA UNIVERSITY THEORY EXAMINATIONS';
    centreLabel = 'CENTRE : 1120 - JAYA SAKTHI ENGINEERING COLLEGE';
  }
  return { title1, centreLabel, isInternal };
}

function formatYearSemRoman(sem: number, passedOutYear?: string): string {
  if (sem === PASSED_OUT_SEMESTER) {
    const cleanYear = (passedOutYear || '').trim();
    return cleanYear ? `PASSED OUT (${cleanYear})` : 'PASSED OUT / ARREAR';
  }
  const map: Record<number, string> = {
    1: 'I/ I',
    2: 'I/ II',
    3: 'II/ III',
    4: 'II/ IV',
    5: 'III/ V',
    6: 'III/ VI',
    7: 'IV/ VII',
    8: 'IV/ VIII',
  };
  return map[sem] || '-';
}

function getFrontPageExamTitle(type: string, date: string, monthYear: string): string {
  const t = (type || '').trim().toUpperCase();
  const dateSuffix = date ? ` (${date})` : '';
  if (t === 'CAT-1') return `CONTINUOUS ASSESSMENT-I${dateSuffix}`;
  if (t === 'CAT-2') return `CONTINUOUS ASSESSMENT-II${dateSuffix}`;
  if (t === 'CAT-3') return `CONTINUOUS ASSESSMENT-III${dateSuffix}`;
  if (t === 'MODEL-1') return `MODEL EXAMINATION-I${dateSuffix}`;
  if (t === 'MODEL-2') return `MODEL EXAMINATION-II${dateSuffix}`;
  if (t === 'MODEL-3') return `MODEL EXAMINATION-III${dateSuffix}`;
  if (t === 'LAB') return `LABORATORY EXAMINATION${dateSuffix}`;
  if (isInternalExam(t)) return `${t}${dateSuffix}`;
  return `ANNA UNIVERSITY THEORY EXAMINATIONS, ${monthYear}${dateSuffix}`;
}

interface FrontPageRoomSummary {
  roomNo: string;
  entries: {
    dept: string;
    yearSem: string;
    regRange: string;
    strength: number;
  }[];
  roomTotal: number;
}

function extractSeatSlots(rollNumber: string | undefined | null): { a: string; b: string } {
  if (!rollNumber) return { a: '', b: '' };
  const parts = String(rollNumber).split('/').map((p) => p.trim().toUpperCase());
  const a = parts[0] && parts[0] !== '-' ? parts[0] : '';
  const b = parts[1] && parts[1] !== '-' ? parts[1] : '';
  return { a, b };
}

function extractRollsFromSeat(rollNumber: string | undefined | null): string[] {
  if (!rollNumber) return [];
  return String(rollNumber)
    .split('/')
    .map((p) => p.trim().toUpperCase())
    .filter((p) => p.length > 0 && p !== '-');
}

function compareRegisterNumbers(a: string, b: string): number {
  const cleanA = a.trim().toUpperCase();
  const cleanB = b.trim().toUpperCase();
  if (/^\d+$/.test(cleanA) && /^\d+$/.test(cleanB)) {
    const bigA = BigInt(cleanA);
    const bigB = BigInt(cleanB);
    if (bigA < bigB) return -1;
    if (bigA > bigB) return 1;
    return cleanA.length - cleanB.length;
  }
  return cleanA.localeCompare(cleanB, undefined, { numeric: true, sensitivity: 'base' });
}

// Formats strictly consecutive same-series register numbers as START-END so NO absent/other-room
// register numbers are ever falsely included, and listed ranges always match STRENGTH 1-to-1.
function formatRegisterNumberRanges(rolls: string[]): string {
  const uniqueSorted = Array.from(
    new Set(rolls.map((r) => r.trim().toUpperCase()).filter((r) => r.length > 0 && r !== '-'))
  ).sort(compareRegisterNumbers);

  if (uniqueSorted.length === 0) return '-';
  if (uniqueSorted.length === 1) return uniqueSorted[0];

  const parseTrailingNumeric = (val: string): { prefix: string; num: bigint; len: number } | null => {
    const m = val.match(/^(.*?)(\d+)$/);
    if (!m) return null;
    return { prefix: m[1], num: BigInt(m[2]), len: val.length };
  };

  const segments: { start: string; end: string }[] = [];
  let segStart = uniqueSorted[0];
  let segEnd = uniqueSorted[0];
  let prevParsed = parseTrailingNumeric(uniqueSorted[0]);

  for (let i = 1; i < uniqueSorted.length; i++) {
    const curr = uniqueSorted[i];
    const currParsed = parseTrailingNumeric(curr);

    const isStrictlyConsecutive =
      prevParsed !== null &&
      currParsed !== null &&
      prevParsed.prefix === currParsed.prefix &&
      prevParsed.len === currParsed.len &&
      currParsed.num - prevParsed.num === 1n;

    if (isStrictlyConsecutive) {
      segEnd = curr;
    } else {
      segments.push({ start: segStart, end: segEnd });
      segStart = curr;
      segEnd = curr;
    }
    prevParsed = currParsed;
  }
  segments.push({ start: segStart, end: segEnd });

  return segments
    .map((s) => (s.start === s.end ? s.start : `${s.start}-${s.end}`))
    .join(', ');
}

function buildStudentLookup(allStudents: SeatingStudent[]) {
  const exactMap = new Map<string, SeatingStudent>();
  const prefixMetaMap = new Map<string, { deptCode: string; semester: number; passedOutYear?: string } | null>();

  for (const st of allStudents) {
    const norm = st.rollNumber.trim().toUpperCase();
    if (!norm) continue;
    exactMap.set(norm, st);

    // Anna University 12-digit register numbers share a 9-char prefix (college + batch year + branch)
    if (norm.length >= 9) {
      const pfx = norm.slice(0, 9);
      const dept = st.deptCode.trim().toUpperCase();
      const sem = Number(st.semester) || 0;
      const year = sem === PASSED_OUT_SEMESTER ? (st.passedOutYear || '').trim() || undefined : undefined;
      if (!prefixMetaMap.has(pfx)) {
        prefixMetaMap.set(pfx, { deptCode: dept, semester: sem, passedOutYear: year });
      } else {
        const existing = prefixMetaMap.get(pfx);
        if (
          existing &&
          (existing.deptCode !== dept || existing.semester !== sem || (existing.passedOutYear || '') !== (year || ''))
        ) {
          prefixMetaMap.set(pfx, null); // Ambiguous prefix
        }
      }
    }
  }

  return { exactMap, prefixMetaMap };
}

function resolveStudentMeta(
  roll: string,
  fallbackDept: string | undefined,
  fallbackSem: number | undefined,
  lookup: ReturnType<typeof buildStudentLookup>
): { deptCode: string; semester: number; passedOutYear?: string } {
  const norm = roll.trim().toUpperCase();
  const exact = lookup.exactMap.get(norm);
  if (exact) {
    const sem = Number(exact.semester) || 0;
    return {
      deptCode: exact.deptCode.trim().toUpperCase(),
      semester: sem,
      passedOutYear: sem === PASSED_OUT_SEMESTER ? (exact.passedOutYear || '').trim() || undefined : undefined,
    };
  }
  if (norm.length >= 9) {
    const inferred = lookup.prefixMetaMap.get(norm.slice(0, 9));
    if (inferred) {
      return inferred;
    }
  }
  const cleanFallback = (fallbackDept || '').trim().toUpperCase();
  return {
    deptCode: cleanFallback && cleanFallback !== 'GENERAL' ? cleanFallback : 'UNLISTED',
    semester: Number(fallbackSem) || 0,
  };
}

function recomputeRoomFromSeats(
  room: RoomAllocationResult,
  allStudents: SeatingStudent[]
): RoomAllocationResult {
  const lookup = buildStudentLookup(allStudents);
  const deptCounts = new Map<string, number>();

  const updatedSeats = room.seats.map((seat) => {
    const { a, b } = extractSeatSlots(seat.rollNumber);
    if (!a && !b) {
      return { ...seat, deptCode: '', semester: 0, deptCodeB: '', semesterB: 0 };
    }

    let deptA = '';
    let semA = 0;
    let deptB = '';
    let semB = 0;

    if (a) {
      const metaA = resolveStudentMeta(a, seat.deptCode, seat.semester, lookup);
      deptA = metaA.deptCode;
      semA = metaA.semester;
      deptCounts.set(deptA, (deptCounts.get(deptA) || 0) + 1);
    }

    if (b) {
      const metaB = resolveStudentMeta(b, seat.deptCodeB, seat.semesterB, lookup);
      deptB = metaB.deptCode;
      semB = metaB.semester;
      deptCounts.set(deptB, (deptCounts.get(deptB) || 0) + 1);
    }

    return {
      ...seat,
      deptCode: deptA,
      semester: semA,
      deptCodeB: deptB,
      semesterB: semB,
    };
  });

  const branchSummary = Array.from(deptCounts.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([dept, count]) => `${dept}(${count})`)
    .join(' ');

  return {
    ...room,
    branchSummary: branchSummary || '-',
    seats: updatedSeats,
  };
}

interface DeptHighlightStyle {
  label: string;
  pdfFontStyle: 'bold' | 'bolditalic';
  pdfFillRgb: [number, number, number] | null;
  pdfTextRgb: [number, number, number];
  underline: boolean;
  doubleUnderline: boolean;
  innerBox: boolean;
  excelBold: boolean;
  excelItalic: boolean;
  excelUnderline: boolean;
  excelFillRgb: string | null;
  excelTextRgb: string;
  uiTdClass: string;
  uiTextClass: string;
}

const DEPT_HIGHLIGHT_PALETTE: DeptHighlightStyle[] = [
  // Primary (largest) department in room: clean bold baseline
  {
    label: 'Bold',
    pdfFontStyle: 'bold',
    pdfFillRgb: null,
    pdfTextRgb: [0, 0, 0],
    underline: false,
    doubleUnderline: false,
    innerBox: false,
    excelBold: true,
    excelItalic: false,
    excelUnderline: false,
    excelFillRgb: null,
    excelTextRgb: '000000',
    uiTdClass: 'bg-white',
    uiTextClass: 'font-bold text-slate-900',
  },
  // 2nd department: Bold + Underline + soft sky highlight
  {
    label: 'Underline',
    pdfFontStyle: 'bold',
    pdfFillRgb: [232, 241, 255],
    pdfTextRgb: [15, 45, 110],
    underline: true,
    doubleUnderline: false,
    innerBox: false,
    excelBold: true,
    excelItalic: false,
    excelUnderline: true,
    excelFillRgb: 'E8F1FF',
    excelTextRgb: '0F2D6E',
    uiTdClass: 'bg-blue-50/90',
    uiTextClass: 'font-bold underline decoration-2 underline-offset-2 text-blue-950',
  },
  // 3rd department: Bold + Italic + soft amber highlight
  {
    label: 'Italic',
    pdfFontStyle: 'bolditalic',
    pdfFillRgb: [254, 243, 199],
    pdfTextRgb: [120, 53, 15],
    underline: false,
    doubleUnderline: false,
    innerBox: false,
    excelBold: true,
    excelItalic: true,
    excelUnderline: false,
    excelFillRgb: 'FEF3C7',
    excelTextRgb: '78350F',
    uiTdClass: 'bg-amber-50/90',
    uiTextClass: 'font-bold italic text-amber-950',
  },
  // 4th department: Bold + Italic + Underline + soft emerald highlight
  {
    label: 'Italic + Underline',
    pdfFontStyle: 'bolditalic',
    pdfFillRgb: [220, 252, 231],
    pdfTextRgb: [6, 78, 59],
    underline: true,
    doubleUnderline: false,
    innerBox: false,
    excelBold: true,
    excelItalic: true,
    excelUnderline: true,
    excelFillRgb: 'DCFCE7',
    excelTextRgb: '064E3B',
    uiTdClass: 'bg-emerald-50/90',
    uiTextClass: 'font-bold italic underline decoration-2 underline-offset-2 text-emerald-950',
  },
  // 5th department: Bold + Double Underline + soft lavender highlight
  {
    label: 'Double Underline',
    pdfFontStyle: 'bold',
    pdfFillRgb: [237, 233, 254],
    pdfTextRgb: [76, 29, 149],
    underline: false,
    doubleUnderline: true,
    innerBox: false,
    excelBold: true,
    excelItalic: false,
    excelUnderline: true,
    excelFillRgb: 'EDE9FE',
    excelTextRgb: '4C1D95',
    uiTdClass: 'bg-violet-50/90',
    uiTextClass: 'font-bold underline decoration-double underline-offset-2 text-violet-950',
  },
  // 6th department: Bold + Boxed Highlight + soft rose tint
  {
    label: 'Boxed',
    pdfFontStyle: 'bold',
    pdfFillRgb: [252, 231, 243],
    pdfTextRgb: [131, 24, 67],
    underline: false,
    doubleUnderline: false,
    innerBox: true,
    excelBold: true,
    excelItalic: true,
    excelUnderline: true,
    excelFillRgb: 'FCE7F3',
    excelTextRgb: '831843',
    uiTdClass: 'bg-rose-50/90',
    uiTextClass: 'font-bold underline decoration-dashed underline-offset-2 text-rose-950',
  },
];

function buildRoomDeptStyles(room: RoomAllocationResult, allStudents: SeatingStudent[]) {
  const lookup = buildStudentLookup(allStudents);
  const deptCounts = new Map<string, number>();
  const rollDeptMap = new Map<string, string>();

  for (const seat of room.seats) {
    const { a, b } = extractSeatSlots(seat.rollNumber);
    if (a) {
      const metaA = resolveStudentMeta(a, seat.deptCode, seat.semester, lookup);
      rollDeptMap.set(a, metaA.deptCode);
      deptCounts.set(metaA.deptCode, (deptCounts.get(metaA.deptCode) || 0) + 1);
    }
    if (b) {
      const metaB = resolveStudentMeta(b, seat.deptCodeB, seat.semesterB, lookup);
      rollDeptMap.set(b, metaB.deptCode);
      deptCounts.set(metaB.deptCode, (deptCounts.get(metaB.deptCode) || 0) + 1);
    }
  }

  // Primary (most frequent) dept gets index 0 (clean bold); all other depts get unique highlight styles
  const sortedDepts = Array.from(deptCounts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0]);
  });

  const deptStyleMap = new Map<string, DeptHighlightStyle>();
  const entries = sortedDepts.map(([dept, count], idx) => {
    const style = DEPT_HIGHLIGHT_PALETTE[idx % DEPT_HIGHLIGHT_PALETTE.length];
    deptStyleMap.set(dept, style);
    return { dept, count, style };
  });

  const getStyleForRoll = (roll: string | undefined | null): DeptHighlightStyle | null => {
    const norm = String(roll || '').trim().toUpperCase();
    if (!norm || norm === '-') return null;
    const dept = rollDeptMap.get(norm);
    if (!dept) return null;
    return deptStyleMap.get(dept) || DEPT_HIGHLIGHT_PALETTE[0];
  };

  return { entries, deptStyleMap, rollDeptMap, getStyleForRoll };
}

function buildFrontPageSummary(
  rooms: RoomAllocationResult[],
  _isInternal: boolean,
  allStudents: SeatingStudent[]
): { rooms: FrontPageRoomSummary[]; grandTotal: number; totalEntryRows: number } {
  const lookup = buildStudentLookup(allStudents);

  const summaryRooms: FrontPageRoomSummary[] = [];
  let grandTotal = 0;
  let totalEntryRows = 0;

  for (const room of rooms) {
    const groups = new Map<string, { dept: string; sem: number; passedOutYear?: string; rolls: string[] }>();

    for (const seat of room.seats) {
      const { a, b } = extractSeatSlots(seat.rollNumber);
      if (a) {
        const metaA = resolveStudentMeta(a, seat.deptCode, seat.semester, lookup);
        const yearA = metaA.semester === PASSED_OUT_SEMESTER ? (metaA.passedOutYear || '').trim() : '';
        const keyA = `${metaA.deptCode}__${metaA.semester}__${yearA}`;
        if (!groups.has(keyA)) {
          groups.set(keyA, {
            dept: metaA.deptCode,
            sem: metaA.semester,
            passedOutYear: yearA || undefined,
            rolls: [],
          });
        }
        groups.get(keyA)!.rolls.push(a);
      }
      if (b) {
        const metaB = resolveStudentMeta(b, seat.deptCodeB, seat.semesterB, lookup);
        const yearB = metaB.semester === PASSED_OUT_SEMESTER ? (metaB.passedOutYear || '').trim() : '';
        const keyB = `${metaB.deptCode}__${metaB.semester}__${yearB}`;
        if (!groups.has(keyB)) {
          groups.set(keyB, {
            dept: metaB.deptCode,
            sem: metaB.semester,
            passedOutYear: yearB || undefined,
            rolls: [],
          });
        }
        groups.get(keyB)!.rolls.push(b);
      }
    }

    const sortedGroups = Array.from(groups.values()).sort((a, b) => {
      const deptCmp = a.dept.localeCompare(b.dept);
      if (deptCmp !== 0) return deptCmp;
      if (a.sem !== b.sem) return a.sem - b.sem;
      return (b.passedOutYear || '').localeCompare(a.passedOutYear || '', undefined, { numeric: true });
    });

    const entries = sortedGroups.map((g) => {
      const uniqueRolls = Array.from(new Set(g.rolls)).sort(compareRegisterNumbers);
      return {
        dept: g.dept,
        yearSem: formatYearSemRoman(g.sem, g.passedOutYear),
        regRange: formatRegisterNumberRanges(uniqueRolls),
        strength: uniqueRolls.length,
      };
    });

    if (entries.length === 0) {
      entries.push({ dept: '-', yearSem: '-', regRange: '-', strength: 0 });
    }

    const roomTotal = entries.reduce((acc, e) => acc + e.strength, 0);
    grandTotal += roomTotal;
    totalEntryRows += entries.length;
    summaryRooms.push({ roomNo: room.roomNo, entries, roomTotal });
  }

  return { rooms: summaryRooms, grandTotal, totalEntryRows };
}

function getRoomStudentCount(room: RoomAllocationResult, _isInternal?: boolean): number {
  const uniqueRolls = new Set<string>();
  for (const seat of room.seats) {
    for (const r of extractRollsFromSeat(seat.rollNumber)) {
      uniqueRolls.add(r);
    }
  }
  return uniqueRolls.size;
}

function findDuplicateAllocations(rooms: RoomAllocationResult[]): {
  duplicateSet: Set<string>;
  details: { roll: string; locations: string[] }[];
} {
  const rollLocations = new Map<string, string[]>();
  for (const room of rooms) {
    for (const seat of room.seats) {
      const { a, b } = extractSeatSlots(seat.rollNumber);
      if (a) {
        const list = rollLocations.get(a) || [];
        list.push(`Hall ${room.roomNo} Seat ${seat.seatNo}${b ? ' (A)' : ''}`);
        rollLocations.set(a, list);
      }
      if (b) {
        const list = rollLocations.get(b) || [];
        list.push(`Hall ${room.roomNo} Seat ${seat.seatNo} (B)`);
        rollLocations.set(b, list);
      }
    }
  }
  const duplicateSet = new Set<string>();
  const details: { roll: string; locations: string[] }[] = [];
  for (const [roll, locations] of rollLocations.entries()) {
    if (locations.length > 1) {
      duplicateSet.add(roll);
      details.push({ roll, locations });
    }
  }
  return { duplicateSet, details };
}

// Standard 26-bench 4-block serpentine layout — common across all exam types and rooms
const STANDARD_BENCH_COUNT = 26;

function buildSerpentineBenchColumns(): {
  b1: (number | string)[];
  b2: (number | string)[];
  b3: (number | string)[];
  b4: (number | string)[];
} {
  return {
    b1: [1, 2, 3, 4, 5, 6, 7],
    b2: ['', 13, 12, 11, 10, 9, 8],
    b3: ['', 14, 15, 16, 17, 18, 19],
    b4: [26, 25, 24, 23, 22, 21, 20],
  };
}

// Build 4-block serpentine grid rows matching the official Anna University seating sheet (Semester exams)
function buildSerpentineRows(room: RoomAllocationResult): {
  s1: number | string;
  r1: string;
  s2: number | string;
  r2: string;
  s3: number | string;
  r3: string;
  s4: number | string;
  r4: string;
}[] {
  const getRoll = (sNum: number | string) => {
    if (sNum === '' || sNum === null || sNum === undefined) return '';
    const found = room.seats.find((st) => Number(st.seatNo) === Number(sNum));
    if (!found || !found.rollNumber) return '';
    const cleaned = found.rollNumber.trim();
    return cleaned === '-' ? '' : cleaned;
  };

  const { b1, b2, b3, b4 } = buildSerpentineBenchColumns();
  return b1.map((_, i) => ({
    s1: b1[i],
    r1: getRoll(b1[i]),
    s2: b2[i],
    r2: getRoll(b2[i]),
    s3: b3[i],
    r3: getRoll(b3[i]),
    s4: b4[i],
    r4: getRoll(b4[i]),
  }));
}

function buildInternalExamRows(room: RoomAllocationResult): {
  b1: number | string; r1a: string; r1b: string;
  b2: number | string; r2a: string; r2b: string;
  b3: number | string; r3a: string; r3b: string;
  b4: number | string; r4a: string; r4b: string;
}[] {
  const getSeatData = (benchNo: number) => {
    const found = room.seats.find((st) => Number(st.seatNo) === benchNo);
    if (!found || !found.rollNumber) return { a: '', b: '' };
    const parts = found.rollNumber.split('/').map((p) => p.trim());
    const a = parts[0] && parts[0] !== '-' ? parts[0] : '';
    const b = parts[1] && parts[1] !== '-' ? parts[1] : '';
    return { a, b };
  };

  const { b1, b2, b3, b4 } = buildSerpentineBenchColumns();

  return b1.map((_, idx) => {
    const d1 = b1[idx] !== '' ? getSeatData(Number(b1[idx])) : { a: '', b: '' };
    const d2 = b2[idx] !== '' ? getSeatData(Number(b2[idx])) : { a: '', b: '' };
    const d3 = b3[idx] !== '' ? getSeatData(Number(b3[idx])) : { a: '', b: '' };
    const d4 = b4[idx] !== '' ? getSeatData(Number(b4[idx])) : { a: '', b: '' };

    return {
      b1: b1[idx], r1a: d1.a, r1b: d1.b,
      b2: b2[idx], r2a: d2.a, r2b: d2.b,
      b3: b3[idx], r3a: d3.a, r3b: d3.b,
      b4: b4[idx], r4a: d4.a, r4b: d4.b,
    };
  });
}

const SEATING_LOCAL_BACKUP_KEY = 'valuatrack_seating_backup_v1';

interface LocalSeatingBackup {
  departments?: SeatingDepartment[];
  students?: SeatingStudent[];
  allocations?: {
    examMonthYear: string;
    examDate: string;
    examSession: 'FN' | 'AN';
    examType?: string;
    examTime?: string;
    roomListInput: string;
    rooms: RoomAllocationResult[];
  } | null;
}

function readLocalSeatingBackup(): LocalSeatingBackup | null {
  try {
    const raw = localStorage.getItem(SEATING_LOCAL_BACKUP_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LocalSeatingBackup;
  } catch {
    return null;
  }
}

function writeLocalSeatingBackup(backup: LocalSeatingBackup) {
  try {
    localStorage.setItem(SEATING_LOCAL_BACKUP_KEY, JSON.stringify(backup));
  } catch {}
}

export const SittingArrangementView: React.FC<SittingArrangementViewProps> = ({
  onBackToLogin,
  seatingAdminId,
  onSeatingLogout,
}) => {
  const initialBackup = useRef<LocalSeatingBackup | null>(readLocalSeatingBackup());

  // Direct Firebase Firestore database state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isConnectingFirebase, setIsConnectingFirebase] = useState(false);
  const [firebaseDbError, setFirebaseDbError] = useState('');
  const [firebasePermissionDenied, setFirebasePermissionDenied] = useState(false);

  // Admin management state (hydrated from local backup immediately so reloads never flash empty)
  const [activeAdminTab, setActiveAdminTab] = useState<'depts' | 'generate'>('generate');
  const [departments, setDepartments] = useState<SeatingDepartment[]>(() =>
    initialBackup.current?.departments && initialBackup.current.departments.length > 0
      ? initialBackup.current.departments
      : DEFAULT_DEPARTMENTS
  );
  const [students, setStudents] = useState<SeatingStudent[]>(() =>
    Array.isArray(initialBackup.current?.students) ? initialBackup.current.students : []
  );
  const [selectedDeptCode, setSelectedDeptCode] = useState<string>('CSE');
  const [selectedSemester, setSelectedSemester] = useState<number>(1);

  // Seating Generation form state
  const [examType, setExamType] = useState(
    () => initialBackup.current?.allocations?.examType || 'ANNA UNIVERSITY THEORY EXAMINATIONS'
  );
  const [examMonthYear, setExamMonthYear] = useState(
    () => initialBackup.current?.allocations?.examMonthYear || 'NOV/DEC 2026'
  );
  const [examDate, setExamDate] = useState(
    () => initialBackup.current?.allocations?.examDate || '23.11.2026'
  );
  const [examSession, setExamSession] = useState<'FN' | 'AN'>(
    () => (initialBackup.current?.allocations?.examSession === 'FN' ? 'FN' : 'AN')
  );
  const [examTime, setExamTime] = useState(
    () => initialBackup.current?.allocations?.examTime || '01:30 PM TO 04:30 PM'
  );
  const [roomListInput, setRoomListInput] = useState(
    () => initialBackup.current?.allocations?.roomListInput || '207 (26), 208 (26), 209 (26)'
  );

  // Per-department semester selection
  const [selectedGenDepts, setSelectedGenDepts] = useState<string[]>([]);
  const [selectedDeptSemMap, setSelectedDeptSemMap] = useState<{ [deptCode: string]: number[] }>({});
  const [selectedArrearYearsMap, setSelectedArrearYearsMap] = useState<{ [deptCode: string]: string[] }>({});

  // Generated results & feedback
  const [generatedRooms, setGeneratedRooms] = useState<RoomAllocationResult[] | null>(() =>
    initialBackup.current?.allocations?.rooms && initialBackup.current.allocations.rooms.length > 0
      ? initialBackup.current.allocations.rooms
      : null
  );
  const [generationNotice, setGenerationNotice] = useState('');
  const [actionFeedback, setActionFeedback] = useState('');

  // Modals / forms
  const [showAddDeptModal, setShowAddDeptModal] = useState(false);
  const [editingDept, setEditingDept] = useState<SeatingDepartment | null>(null);
  const [deptCodeInput, setDeptCodeInput] = useState('');
  const [deptNameInput, setDeptNameInput] = useState('');

  const [addMode, setAddMode] = useState<'single' | 'bulk'>('single');
  const [singleRollInput, setSingleRollInput] = useState('');
  const [singleNameInput, setSingleNameInput] = useState('');
  const [bulkRollsInput, setBulkRollsInput] = useState('');
  const [passedOutYearInput, setPassedOutYearInput] = useState('2025');
  const [passedOutYearFilter, setPassedOutYearFilter] = useState<string>('ALL');
  const [editingStudent, setEditingStudent] = useState<SeatingStudent | null>(null);
  const [editRollInput, setEditRollInput] = useState('');
  const [editNameInput, setEditNameInput] = useState('');
  const [editPassedOutYearInput, setEditPassedOutYearInput] = useState('');

  // In-app confirmation dialog (replaces blocked iframe window.confirm)
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [showDownloadAllModal, setShowDownloadAllModal] = useState(false);

  const departmentsRef = useRef(departments);
  departmentsRef.current = departments;
  const studentsRef = useRef(students);
  studentsRef.current = students;
  const generatedRoomsRef = useRef(generatedRooms);
  generatedRoomsRef.current = generatedRooms;
  const allocMetaRef = useRef({
    examMonthYear,
    examDate,
    examSession,
    examType,
    examTime,
    roomListInput,
  });
  allocMetaRef.current = {
    examMonthYear,
    examDate,
    examSession,
    examType,
    examTime,
    roomListInput,
  };
  const firebaseUserRef = useRef(firebaseUser);
  firebaseUserRef.current = firebaseUser;
  const legacyStateRef = useRef<SeatingBackendState | null>(null);
  const localAllocationEditUntilRef = useRef<number>(0);
  const allocationSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedAllocSigRef = useRef<string>('');
  const hasHydratedRef = useRef<boolean>(false);

  const sortDepartments = useCallback((list: SeatingDepartment[]): SeatingDepartment[] => {
    const defaultOrder = new Map(DEFAULT_DEPARTMENTS.map((d, idx) => [d.code.toUpperCase(), idx]));
    return [...list].sort((a, b) => {
      const idxA = defaultOrder.get(a.code.trim().toUpperCase());
      const idxB = defaultOrder.get(b.code.trim().toUpperCase());
      if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
      if (idxA !== undefined) return -1;
      if (idxB !== undefined) return 1;
      return a.code.localeCompare(b.code);
    });
  }, []);

  // Continuously mirror authoritative Firebase state into local cache for fast initial paint
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    writeLocalSeatingBackup({
      departments,
      students,
      allocations:
        generatedRooms && generatedRooms.length > 0
          ? {
              examMonthYear,
              examDate,
              examSession,
              examType,
              examTime,
              roomListInput,
              rooms: generatedRooms,
            }
          : null,
    });
  }, [departments, students, generatedRooms, examMonthYear, examDate, examSession, examType, examTime, roomListInput]);

  const handleFirebaseWriteError = useCallback((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err || '');
    const lower = msg.toLowerCase();
    if (lower.includes('quota exceeded')) {
      setFirebasePermissionDenied(false);
      setFirebaseDbError(
        'Firebase Firestore daily free-tier quota exceeded (resets at midnight Pacific). Please try again after reset or upgrade the Firestore plan.'
      );
      return;
    }
    if (lower.includes('permission') || lower.includes('insufficient')) {
      setFirebasePermissionDenied(true);
      setFirebaseDbError(
        'Access denied by Firebase security rules. Please sign in with the authorized admin Google account.'
      );
      return;
    }
    setFirebasePermissionDenied(false);
    setFirebaseDbError('Unable to save to Firebase database. Please check your connection and try again.');
  }, []);

  const persistAllocationNow = useCallback(
    async (payload: {
      examMonthYear: string;
      examDate: string;
      examSession: 'FN' | 'AN';
      examType: string;
      examTime: string;
      roomListInput: string;
      rooms: RoomAllocationResult[];
    }) => {
      if (!firebaseUserRef.current) return;
      const sig = JSON.stringify(payload);
      if (sig === lastSavedAllocSigRef.current) return;
      lastSavedAllocSigRef.current = sig;
      localAllocationEditUntilRef.current = Date.now() + 2500;
      try {
        await saveSeatingAllocationToFirestore(payload);
        setFirebaseDbError('');
        setFirebasePermissionDenied(false);
      } catch (err) {
        console.error('Error saving seating allocation to Firebase:', err);
        handleFirebaseWriteError(err);
      }
    },
    [handleFirebaseWriteError]
  );

  const persistAllocationDebounced = useCallback(
    (payload: {
      examMonthYear: string;
      examDate: string;
      examSession: 'FN' | 'AN';
      examType: string;
      examTime: string;
      roomListInput: string;
      rooms: RoomAllocationResult[];
    }) => {
      localAllocationEditUntilRef.current = Date.now() + 2500;
      if (allocationSaveTimerRef.current) {
        clearTimeout(allocationSaveTimerRef.current);
      }
      allocationSaveTimerRef.current = setTimeout(() => {
        allocationSaveTimerRef.current = null;
        persistAllocationNow(payload);
      }, 1000);
    },
    [persistAllocationNow]
  );

  useEffect(() => {
    return () => {
      if (allocationSaveTimerRef.current) {
        clearTimeout(allocationSaveTimerRef.current);
      }
    };
  }, []);

  // Reconcile selectedDeptCode & generator selections whenever departments change
  useEffect(() => {
    const validCodes = new Set(departments.map((d) => d.code));
    if (departments.length > 0 && !validCodes.has(selectedDeptCode)) {
      setSelectedDeptCode(departments[0].code);
    }
    setSelectedGenDepts((prev) => prev.filter((code) => validCodes.has(code)));
    setSelectedDeptSemMap((prev) => {
      const next: { [deptCode: string]: number[] } = {};
      for (const [k, v] of Object.entries(prev)) {
        if (validCodes.has(k)) next[k] = v;
      }
      return next;
    });
    setSelectedArrearYearsMap((prev) => {
      const next: { [deptCode: string]: string[] } = {};
      for (const [k, v] of Object.entries(prev)) {
        if (validCodes.has(k)) next[k] = v;
      }
      return next;
    });
  }, [departments, selectedDeptCode]);

  useEffect(() => {
    setPassedOutYearFilter('ALL');
  }, [selectedDeptCode, selectedSemester]);

  // 1. Firebase Auth readiness listener
  useEffect(() => {
    const unsubAuth = subscribeFirebaseAuth((user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsubAuth();
  }, []);

  // 2. Direct Firebase Firestore live subscription (with one-time non-destructive migration if Firestore starts empty)
  const firebaseUid = firebaseUser?.uid || null;

  useEffect(() => {
    if (!authReady || !firebaseUid) return;

    const MIGRATION_FLAG_KEY = 'valuatrack_firebase_migrated_v1';
    const alreadyMigrated = (() => {
      try {
        return localStorage.getItem(MIGRATION_FLAG_KEY) === '1';
      } catch {
        return false;
      }
    })();
    const markMigrated = () => {
      try {
        localStorage.setItem(MIGRATION_FLAG_KEY, '1');
      } catch {}
    };

    let active = true;
    let didInitialDeptSync = false;
    let didInitialStudSync = false;
    let didInitialAllocSync = false;

    const legacyPromise: Promise<SeatingBackendState | null> = alreadyMigrated
      ? Promise.resolve(null)
      : fetchSeatingState()
          .then((state) => {
            if (active) legacyStateRef.current = state;
            return state;
          })
          .catch(() => null);

    const unsubFirestore = subscribeSeatingFirestore({
      onDepartments: (cloudDepts, meta) => {
        if (meta.fromCache && cloudDepts.length === 0) return;

        if (!didInitialDeptSync) {
          didInitialDeptSync = true;
          setFirebaseDbError('');
          setFirebasePermissionDenied(false);

          if (cloudDepts.length > 0) {
            setDepartments(sortDepartments(cloudDepts));
            hasHydratedRef.current = true;
            markMigrated();
            return;
          }

          // Firestore has no departments yet: seed once from legacy data or defaults
          legacyPromise.then((legacy) => {
            if (!active) return;
            const seedDepts =
              legacy?.departments && legacy.departments.length > 0
                ? legacy.departments
                : DEFAULT_DEPARTMENTS;
            setDepartments(sortDepartments(seedDepts));
            hasHydratedRef.current = true;
            saveSeatingDeptsBatchToFirestore(seedDepts)
              .then(() => markMigrated())
              .catch((err) => {
                handleFirebaseWriteError(err);
              });
          });
          return;
        }

        setDepartments(sortDepartments(cloudDepts));
        hasHydratedRef.current = true;
      },
      onStudents: (cloudStudents, meta) => {
        if (meta.fromCache && cloudStudents.length === 0) return;

        if (!didInitialStudSync) {
          didInitialStudSync = true;
          setFirebaseDbError('');
          setFirebasePermissionDenied(false);

          if (cloudStudents.length > 0 || alreadyMigrated) {
            setStudents(cloudStudents);
            hasHydratedRef.current = true;
            markMigrated();
            return;
          }

          // One-time migration if Firestore starts empty and legacy data exists
          legacyPromise.then((legacy) => {
            if (!active) return;
            const backup = readLocalSeatingBackup();
            const legacyStudents =
              legacy?.students && legacy.students.length > 0
                ? legacy.students
                : backup?.students && backup.students.length > 0
                  ? backup.students
                  : [];

            if (legacyStudents.length > 0) {
              setStudents(legacyStudents);
              hasHydratedRef.current = true;
              saveSeatingStudentsBatchToFirestore(legacyStudents)
                .then(() => markMigrated())
                .catch((err) => {
                  handleFirebaseWriteError(err);
                });
            } else {
              setStudents([]);
              hasHydratedRef.current = true;
              markMigrated();
            }
          });
          return;
        }

        setStudents(cloudStudents);
        hasHydratedRef.current = true;
      },
      onAllocation: (cloudAlloc, meta) => {
        if (meta.fromCache && !cloudAlloc) return;
        if (Date.now() < localAllocationEditUntilRef.current) return;

        if (!didInitialAllocSync) {
          didInitialAllocSync = true;
          if (cloudAlloc && cloudAlloc.rooms.length > 0) {
            setExamMonthYear(cloudAlloc.examMonthYear);
            setExamDate(cloudAlloc.examDate);
            setExamSession(cloudAlloc.examSession);
            if (cloudAlloc.examType) setExamType(cloudAlloc.examType);
            if (cloudAlloc.examTime) setExamTime(cloudAlloc.examTime);
            if (cloudAlloc.roomListInput) setRoomListInput(cloudAlloc.roomListInput);
            setGeneratedRooms(cloudAlloc.rooms);
            hasHydratedRef.current = true;
            markMigrated();
            return;
          }

          if (alreadyMigrated) {
            hasHydratedRef.current = true;
            return;
          }

          legacyPromise.then((legacy) => {
            if (!active) return;
            const backup = readLocalSeatingBackup();
            const legacyAlloc =
              legacy?.allocations && legacy.allocations.rooms && legacy.allocations.rooms.length > 0
                ? legacy.allocations
                : backup?.allocations && backup.allocations.rooms && backup.allocations.rooms.length > 0
                  ? backup.allocations
                  : null;

            if (legacyAlloc && legacyAlloc.rooms.length > 0) {
              setExamMonthYear(legacyAlloc.examMonthYear);
              setExamDate(legacyAlloc.examDate);
              setExamSession(legacyAlloc.examSession);
              if (legacyAlloc.examType) setExamType(legacyAlloc.examType);
              if (legacyAlloc.examTime) setExamTime(legacyAlloc.examTime);
              if (legacyAlloc.roomListInput) setRoomListInput(legacyAlloc.roomListInput);
              setGeneratedRooms(legacyAlloc.rooms);
              saveSeatingAllocationToFirestore(legacyAlloc)
                .then(() => markMigrated())
                .catch((err) => {
                  handleFirebaseWriteError(err);
                });
            }
            hasHydratedRef.current = true;
          });
          return;
        }

        if (cloudAlloc && cloudAlloc.rooms.length > 0) {
          setExamMonthYear(cloudAlloc.examMonthYear);
          setExamDate(cloudAlloc.examDate);
          setExamSession(cloudAlloc.examSession);
          if (cloudAlloc.examType) setExamType(cloudAlloc.examType);
          if (cloudAlloc.examTime) setExamTime(cloudAlloc.examTime);
          if (cloudAlloc.roomListInput) setRoomListInput(cloudAlloc.roomListInput);
          setGeneratedRooms(cloudAlloc.rooms);
        }
      },
      onError: (err) => {
        handleFirebaseWriteError(err);
      },
    });

    return () => {
      active = false;
      unsubFirestore();
    };
  }, [authReady, firebaseUid, handleFirebaseWriteError, sortDepartments]);

  const showTempFeedback = (msg: string) => {
    setActionFeedback(msg);
    setTimeout(() => {
      setActionFeedback((curr) => (curr === msg ? '' : curr));
    }, 3500);
  };

  const handleFirebaseSignIn = async () => {
    if (isConnectingFirebase) return;
    setIsConnectingFirebase(true);
    setFirebaseDbError('');
    setFirebasePermissionDenied(false);
    try {
      const res = await signInWithGoogle();
      if (!res.success) {
        if (!res.cancelled || res.message) {
          setFirebaseDbError(res.message || 'Firebase Google sign-in failed.');
        }
      }
    } finally {
      setIsConnectingFirebase(false);
    }
  };

  const handleSwitchFirebaseAccount = async () => {
    await logoutFirebase();
    setFirebaseDbError('');
    setFirebasePermissionDenied(false);
    await handleFirebaseSignIn();
  };

  // Department actions (Stored directly in Firebase Firestore)
  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = deptCodeInput.trim().toUpperCase();
    const name = deptNameInput.trim();
    if (!code || !name) return;

    try {
      if (editingDept) {
        const oldCode = editingDept.code.trim().toUpperCase();
        const duplicate = departments.some(
          (d) => d.id !== editingDept.id && d.code.trim().toUpperCase() === code
        );
        if (duplicate) {
          setActionFeedback(`Department code "${code}" already exists.`);
          return;
        }

        const updatedDept: SeatingDepartment = { id: editingDept.id, code, name };
        await saveSeatingDeptToFirestore(updatedDept);

        const nextDepts = sortDepartments(
          departments.map((d) => (d.id === editingDept.id ? updatedDept : d))
        );
        setDepartments(nextDepts);

        let nextStudents = students;
        if (oldCode !== code) {
          const affected: SeatingStudent[] = [];
          nextStudents = students.map((s) => {
            if (s.deptCode.trim().toUpperCase() === oldCode) {
              const updatedStud = { ...s, deptCode: code };
              affected.push(updatedStud);
              return updatedStud;
            }
            return s;
          });
          setStudents(nextStudents);
          if (affected.length > 0) {
            await saveSeatingStudentsBatchToFirestore(affected);
          }
          if (selectedDeptCode.trim().toUpperCase() === oldCode) {
            setSelectedDeptCode(code);
          }
          if (generatedRooms && generatedRooms.length > 0) {
            const refreshedRooms = generatedRooms.map((rm) => {
              const updatedSeats = rm.seats.map((seat) => ({
                ...seat,
                deptCode:
                  (seat.deptCode || '').trim().toUpperCase() === oldCode
                    ? code
                    : seat.deptCode,
                deptCodeB:
                  (seat.deptCodeB || '').trim().toUpperCase() === oldCode
                    ? code
                    : seat.deptCodeB,
              }));
              return recomputeRoomFromSeats({ ...rm, seats: updatedSeats }, nextStudents);
            });
            setGeneratedRooms(refreshedRooms);
            persistAllocationDebounced({
              examMonthYear,
              examDate,
              examSession,
              examType,
              examTime,
              roomListInput,
              rooms: refreshedRooms,
            });
          }
        }
        setFirebaseDbError('');
        showTempFeedback(`Updated department ${code}`);
      } else {
        const duplicate = departments.some((d) => d.code.trim().toUpperCase() === code);
        if (duplicate) {
          setActionFeedback(`Department code "${code}" already exists.`);
          return;
        }

        const newDept: SeatingDepartment = {
          id: sanitizeFirestoreId(`dept-${code.toLowerCase()}-${Date.now()}`, 'dept'),
          code,
          name,
        };
        await saveSeatingDeptToFirestore(newDept);
        setDepartments((prev) =>
          sortDepartments(prev.some((d) => d.id === newDept.id) ? prev : [...prev, newDept])
        );
        setFirebaseDbError('');
        showTempFeedback(`Saved department ${code}`);
      }
      setShowAddDeptModal(false);
      setEditingDept(null);
      setDeptCodeInput('');
      setDeptNameInput('');
    } catch (err) {
      console.error('Error saving department to Firebase:', err);
      handleFirebaseWriteError(err);
      setActionFeedback('Failed to save department to Firebase. Please try again.');
    }
  };

  const requestDeleteDepartment = (e: React.MouseEvent, dept: SeatingDepartment) => {
    e.preventDefault();
    e.stopPropagation();
    setConfirmDialog({
      title: `Delete Department ${dept.code}?`,
      message: `This will permanently delete "${dept.code} - ${dept.name}" and all student roll numbers enrolled under this department across all semesters.`,
      confirmLabel: 'Delete Department',
      onConfirm: async () => {
        try {
          const deptCodeUpper = dept.code.trim().toUpperCase();
          const studentsToDelete = students.filter(
            (s) => s.deptCode.trim().toUpperCase() === deptCodeUpper
          );
          await deleteSeatingDeptFromFirestore(dept.id);
          if (studentsToDelete.length > 0) {
            await deleteSeatingStudentsBatchFromFirestore(studentsToDelete.map((s) => s.id));
          }
          setDepartments((prev) => prev.filter((d) => d.id !== dept.id));
          setStudents((prev) =>
            prev.filter((s) => s.deptCode.trim().toUpperCase() !== deptCodeUpper)
          );
          setFirebaseDbError('');
          showTempFeedback(`Deleted department ${dept.code}`);
        } catch (err) {
          console.error('Error deleting department from Firebase:', err);
          handleFirebaseWriteError(err);
        }
      },
    });
  };

  // Student actions (Stored directly in Firebase Firestore)
  const handleAddStudents = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const isPassedOut = selectedSemester === PASSED_OUT_SEMESTER;
      const defaultYear = isPassedOut ? passedOutYearInput.trim() : undefined;
      if (isPassedOut && !defaultYear) {
        setActionFeedback('Please enter the Passed Out / Batch Year (e.g. 2024 or 2025).');
        return;
      }

      const payload: {
        deptCode: string;
        semester: number;
        rollNumber: string;
        studentName?: string;
        passedOutYear?: string;
      }[] = [];

      if (addMode === 'single') {
        const roll = singleRollInput.trim().toUpperCase();
        if (!roll) return;
        payload.push({
          deptCode: selectedDeptCode,
          semester: selectedSemester,
          rollNumber: roll,
          studentName: singleNameInput.trim() || `Student ${roll}`,
          ...(isPassedOut ? { passedOutYear: defaultYear } : {}),
        });
      } else {
        if (!bulkRollsInput.trim()) return;
        const lines = bulkRollsInput
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        const looksLikeYear = (tok: string) =>
          /^(19|20)\d{2}(\s*[-–]\s*(19|20)?\d{2,4})?$/.test(tok.trim());
        const looksLikeRoll = (tok: string) =>
          !looksLikeYear(tok) && /^[A-Z0-9-]{4,}$/i.test(tok) && /\d/.test(tok);

        for (const line of lines) {
          const parts = line.split(/[,\t]/).map((p) => p.trim()).filter(Boolean);
          if (parts.length === 0) continue;
          if (parts.length >= 2 && parts.every(looksLikeRoll)) {
            for (const tok of parts) {
              const roll = tok.toUpperCase();
              payload.push({
                deptCode: selectedDeptCode,
                semester: selectedSemester,
                rollNumber: roll,
                studentName: `Student ${roll}`,
                ...(isPassedOut ? { passedOutYear: defaultYear } : {}),
              });
            }
          } else if (isPassedOut && parts.length === 2 && looksLikeYear(parts[1])) {
            const roll = parts[0].toUpperCase();
            if (roll) {
              payload.push({
                deptCode: selectedDeptCode,
                semester: selectedSemester,
                rollNumber: roll,
                studentName: `Student ${roll}`,
                passedOutYear: parts[1].trim() || defaultYear,
              });
            }
          } else {
            const roll = parts[0].toUpperCase();
            const name = parts[1] || `Student ${roll}`;
            const lineYear = isPassedOut ? (parts[2] ? parts[2].trim() : defaultYear) : undefined;
            if (roll) {
              payload.push({
                deptCode: selectedDeptCode,
                semester: selectedSemester,
                rollNumber: roll,
                studentName: name,
                ...(isPassedOut ? { passedOutYear: lineYear } : {}),
              });
            }
          }
        }
      }

      if (payload.length === 0) return;

      const existingKeys = new Set(
        students.map(
          (s) =>
            `${s.deptCode.trim().toUpperCase()}__${Number(s.semester)}__${s.rollNumber.trim().toUpperCase()}`
        )
      );
      const now = Date.now();
      const toAdd: SeatingStudent[] = [];

      payload.forEach((item, idx) => {
        const cleanDept = item.deptCode.trim().toUpperCase();
        const cleanSem = Number(item.semester);
        const cleanRoll = item.rollNumber.trim().toUpperCase();
        const key = `${cleanDept}__${cleanSem}__${cleanRoll}`;
        if (!cleanRoll || existingKeys.has(key)) return;
        existingKeys.add(key);
        toAdd.push({
          id: sanitizeFirestoreId(`stud-${now}-${idx}-${cleanRoll}`, 'stud'),
          deptCode: cleanDept,
          semester: cleanSem,
          rollNumber: cleanRoll,
          studentName: item.studentName || `Student ${cleanRoll}`,
          ...(item.passedOutYear ? { passedOutYear: item.passedOutYear } : {}),
        });
      });

      const targetLabel = `${selectedDeptCode} ${formatSemesterLabel(selectedSemester)}${
        isPassedOut && defaultYear ? ` (${defaultYear})` : ''
      }`;

      if (toAdd.length > 0) {
        await saveSeatingStudentsBatchToFirestore(toAdd);
        setStudents((prev) => {
          const prevIds = new Set(prev.map((s) => s.id));
          return [...prev, ...toAdd.filter((s) => !prevIds.has(s.id))];
        });
        setFirebaseDbError('');
        showTempFeedback(
          `Saved ${toAdd.length} student${toAdd.length === 1 ? '' : 's'} to ${targetLabel}`
        );
      } else {
        showTempFeedback('All entered roll numbers already exist in this section.');
      }

      setSingleRollInput('');
      setSingleNameInput('');
      setBulkRollsInput('');
    } catch (err) {
      console.error('Error adding students to Firebase:', err);
      handleFirebaseWriteError(err);
      setActionFeedback('Failed to save student roll numbers to Firebase.');
    }
  };

  const handleUpdateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent || !editRollInput.trim()) return;
    try {
      const oldRoll = editingStudent.rollNumber.trim().toUpperCase();
      const rollNumber = editRollInput.trim().toUpperCase();
      const studentName = editNameInput.trim() || editingStudent.studentName;
      const isPassedOut = Number(editingStudent.semester) === PASSED_OUT_SEMESTER;
      const passedOutYear = isPassedOut ? editPassedOutYearInput.trim() : undefined;

      const updatedStudent: SeatingStudent = {
        ...editingStudent,
        rollNumber,
        studentName,
        ...(isPassedOut ? { passedOutYear } : {}),
      };

      await saveSeatingStudentToFirestore(updatedStudent);
      const nextStudents = students.map((s) =>
        s.id === editingStudent.id ? updatedStudent : s
      );
      setStudents(nextStudents);
      setFirebaseDbError('');

      // Propagate corrected register number immediately into active seating rooms & Front Pages
      if (oldRoll !== rollNumber && generatedRooms && generatedRooms.length > 0) {
        let changedAnyRoom = false;
        const patchedRooms = generatedRooms.map((rm) => {
          let roomChanged = false;
          const patchedSeats = rm.seats.map((seat) => {
            if (!seat.rollNumber) return seat;
            const rawParts = seat.rollNumber.split('/').map((p) => p.trim());
            let seatChanged = false;
            const updatedParts = rawParts.map((part) => {
              if (part.toUpperCase() === oldRoll) {
                seatChanged = true;
                return rollNumber;
              }
              return part;
            });
            if (!seatChanged) return seat;
            roomChanged = true;
            return {
              ...seat,
              rollNumber: updatedParts.length > 1 ? updatedParts.join(' / ') : updatedParts[0],
            };
          });
          if (!roomChanged) return rm;
          changedAnyRoom = true;
          return recomputeRoomFromSeats({ ...rm, seats: patchedSeats }, nextStudents);
        });

        if (changedAnyRoom) {
          setGeneratedRooms(patchedRooms);
          persistAllocationDebounced({
            examMonthYear,
            examDate,
            examSession,
            examType,
            examTime,
            roomListInput,
            rooms: patchedRooms,
          });
        }
      }

      showTempFeedback(`Updated student ${rollNumber}`);
      setEditingStudent(null);
      setEditRollInput('');
      setEditNameInput('');
      setEditPassedOutYearInput('');
    } catch (err) {
      console.error('Error updating student in Firebase:', err);
      handleFirebaseWriteError(err);
    }
  };

  const handleDeleteStudent = async (id: string) => {
    try {
      await deleteSeatingStudentFromFirestore(id);
      setStudents((prev) => prev.filter((s) => s.id !== id));
      setFirebaseDbError('');
    } catch (err) {
      console.error('Error deleting student from Firebase:', err);
      handleFirebaseWriteError(err);
    }
  };

  const requestDeleteAllSemesterStudents = () => {
    const target = students.filter(
      (s) =>
        s.deptCode.trim().toUpperCase() === selectedDeptCode.trim().toUpperCase() &&
        Number(s.semester) === selectedSemester
    );
    if (target.length === 0) return;

    const semLabel = formatSemesterLabel(selectedSemester);
    const semLong = formatSemesterLong(selectedSemester);

    setConfirmDialog({
      title: `Delete All Students in ${selectedDeptCode} - ${semLabel}?`,
      message: `This will remove all ${target.length} student roll numbers in ${selectedDeptCode} ${semLong}.`,
      confirmLabel: 'Delete Students',
      onConfirm: async () => {
        try {
          const targetIds = new Set(target.map((s) => s.id));
          await deleteSeatingStudentsBatchFromFirestore(Array.from(targetIds));
          setStudents((prev) => prev.filter((s) => !targetIds.has(s.id)));
          setFirebaseDbError('');
          showTempFeedback(`Cleared all students in ${selectedDeptCode} ${semLabel}`);
        } catch (err) {
          console.error('Error clearing semester students in Firebase:', err);
          handleFirebaseWriteError(err);
        }
      },
    });
  };

  const requestDeleteAllStudentsGlobal = () => {
    if (students.length === 0) return;
    setConfirmDialog({
      title: 'Delete ALL Students Globally?',
      message: `WARNING: This will permanently delete all ${students.length} student roll numbers across ALL departments and ALL semesters.`,
      confirmLabel: 'Delete All Students',
      onConfirm: async () => {
        try {
          const allIds = students.map((s) => s.id);
          await deleteSeatingStudentsBatchFromFirestore(allIds);
          setStudents([]);
          setFirebaseDbError('');
          showTempFeedback('Cleared all students across all departments.');
        } catch (err) {
          console.error('Error clearing all students in Firebase:', err);
          handleFirebaseWriteError(err);
        }
      },
    });
  };

  // Eligible students helper (deduplicated by normalized register number so counts always match allocation)
  const getEligibleStudents = () => {
    const matched = students.filter((s) => {
      const sDept = String(s.deptCode || '').trim().toUpperCase();
      const sSem = Number(s.semester);
      return selectedGenDepts.some((dept) => {
        if (sDept === dept.trim().toUpperCase()) {
          const sems = selectedDeptSemMap[dept] || [];
          if (!sems.includes(sSem)) return false;
          if (sSem === PASSED_OUT_SEMESTER) {
            const yearFilters = selectedArrearYearsMap[dept] || [];
            if (yearFilters.length > 0) {
              const studentYear = (s.passedOutYear || '').trim() || 'Unspecified';
              return yearFilters.includes(studentYear);
            }
          }
          return true;
        }
        return false;
      });
    });
    const seen = new Set<string>();
    const unique: SeatingStudent[] = [];
    for (const st of matched) {
      const norm = String(st.rollNumber || '').trim().toUpperCase();
      if (!norm || norm === '-' || seen.has(norm)) continue;
      seen.add(norm);
      unique.push({ ...st, rollNumber: norm });
    }
    return unique;
  };

  // Automatic Alternative Seating Arrangement Generator Algorithm
  const handleGenerateSeatingArrangement = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerationNotice('');

    if (selectedGenDepts.length === 0) {
      setGenerationNotice('Please select at least one department.');
      return;
    }

    for (const d of selectedGenDepts) {
      if (!selectedDeptSemMap[d] || selectedDeptSemMap[d].length === 0) {
        setGenerationNotice(`Please select at least one semester for department ${d}.`);
        return;
      }
    }

    const isInternal = isInternalExam(examType);
    const defaultStudentCapacity = isInternal ? STANDARD_BENCH_COUNT * 2 : STANDARD_BENCH_COUNT;

    const roomMatches = roomListInput
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean);
    const roomsConfig: { roomNo: string; capacity: number }[] = [];
    for (const rm of roomMatches) {
      const match = rm.match(/^([^(]+)\((\d+)\)$/);
      if (match) {
        roomsConfig.push({
          roomNo: match[1].trim(),
          capacity: Math.max(1, parseInt(match[2], 10)),
        });
      } else {
        roomsConfig.push({ roomNo: rm, capacity: defaultStudentCapacity });
      }
    }

    if (roomsConfig.length === 0) {
      setGenerationNotice('Please specify at least one room and capacity.');
      return;
    }

    const eligibleStudents = getEligibleStudents();
    if (eligibleStudents.length === 0) {
      setGenerationNotice(
        'No students found for the selected department and semester combinations. Please add students in "Departments & Sem Students" first.'
      );
      return;
    }

    // Deduplicate eligible students by normalized register number so no student is ever allocated twice
    const seenRolls = new Set<string>();
    const uniqueEligibleStudents: SeatingStudent[] = [];
    for (const st of eligibleStudents) {
      const normRoll = String(st.rollNumber || '').trim().toUpperCase();
      if (!normRoll || normRoll === '-' || seenRolls.has(normRoll)) continue;
      seenRolls.add(normRoll);
      uniqueEligibleStudents.push({ ...st, rollNumber: normRoll });
    }

    // Group by Dept+Sem, sort register numbers accurately inside each group, and interleave round-robin
    const grouped: Record<string, SeatingStudent[]> = {};
    for (const st of uniqueEligibleStudents) {
      const key = `${st.deptCode.trim().toUpperCase()}__${st.semester}`;
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(st);
    }

    const queues = Object.values(grouped)
      .map((arr) => [...arr].sort((a, b) => compareRegisterNumbers(a.rollNumber, b.rollNumber)))
      .sort((a, b) => b.length - a.length);

    const interleavedStudents: SeatingStudent[] = [];
    let hasMore = true;
    while (hasMore) {
      hasMore = false;
      for (const q of queues) {
        if (q.length > 0) {
          interleavedStudents.push(q.shift()!);
          hasMore = true;
        }
      }
    }

    let studentIdx = 0;
    const allocationResults: RoomAllocationResult[] = [];
    const standardBenches = STANDARD_BENCH_COUNT;
    const physicalMaxStudents = isInternal ? standardBenches * 2 : standardBenches;
    const cappedRooms: string[] = [];

    for (const room of roomsConfig) {
      if (studentIdx >= interleavedStudents.length) break;

      const requestedStudentCapacity = Math.max(1, room.capacity);
      const allowedStudentsInRoom = Math.min(requestedStudentCapacity, physicalMaxStudents);
      if (requestedStudentCapacity > physicalMaxStudents) {
        cappedRooms.push(`${room.roomNo} (${requestedStudentCapacity} -> max ${physicalMaxStudents})`);
      }

      const remainingTotal = interleavedStudents.length - studentIdx;
      const roomStudentCount = Math.min(remainingTotal, allowedStudentsInRoom);
      const roomStudents = interleavedStudents.slice(studentIdx, studentIdx + roomStudentCount);
      studentIdx += roomStudents.length;

      const seatsMap: Record<
        number,
        {
          rollNumber: string;
          deptCode?: string;
          semester?: number;
          deptCodeB?: string;
          semesterB?: number;
          hasSecond?: boolean;
        }
      > = {};
      const N = roomStudents.length;

      if (isInternal) {
        if (N >= standardBenches) {
          // Fill Seat A on all 26 standard benches, then pair extra students into Seat B preferring different dept/sem
          for (let i = 0; i < standardBenches; i++) {
            seatsMap[i + 1] = {
              rollNumber: roomStudents[i].rollNumber,
              deptCode: roomStudents[i].deptCode,
              semester: roomStudents[i].semester,
              hasSecond: false,
            };
          }

          const alternateOrder: number[] = [];
          for (let i = 0; i < standardBenches; i += 2) alternateOrder.push(i + 1);
          for (let i = 1; i < standardBenches; i += 2) alternateOrder.push(i + 1);

          for (let extraIdx = standardBenches; extraIdx < N; extraIdx++) {
            const stExtra = roomStudents[extraIdx];
            const openBenches = alternateOrder.filter((sNum) => seatsMap[sNum] && !seatsMap[sNum].hasSecond);
            if (openBenches.length === 0) break;

            // Prefer bench with different dept+sem, else first open alternating bench
            const chosenSeatNum =
              openBenches.find((sNum) => {
                const ex = seatsMap[sNum];
                return (
                  (ex.deptCode || '').toUpperCase() !== stExtra.deptCode.toUpperCase() ||
                  Number(ex.semester) !== Number(stExtra.semester)
                );
              }) ?? openBenches[0];

            const existing = seatsMap[chosenSeatNum];
            existing.rollNumber = `${existing.rollNumber} / ${stExtra.rollNumber}`;
            existing.deptCodeB = stExtra.deptCode;
            existing.semesterB = stExtra.semester;
            existing.hasSecond = true;
          }
        } else if (N > 0) {
          // Fewer students than 26 standard benches -> even spacing across 26 benches on Seat A
          const step = standardBenches / N;
          for (let i = 0; i < N; i++) {
            const seatNum = Math.min(standardBenches, Math.floor(i * step) + 1);
            const st = roomStudents[i];
            let targetSeat = seatNum;
            while (seatsMap[targetSeat] && targetSeat <= standardBenches) {
              targetSeat++;
            }
            if (targetSeat > standardBenches) {
              for (let s = 1; s <= standardBenches; s++) {
                if (!seatsMap[s]) {
                  targetSeat = s;
                  break;
                }
              }
            }
            seatsMap[targetSeat] = {
              rollNumber: st.rollNumber,
              deptCode: st.deptCode,
              semester: st.semester,
            };
          }
        }
      } else {
        // Anna University Theory Examinations: 1 student per bench across the 26 standard benches, up to room capacity
        for (let i = 0; i < Math.min(N, standardBenches); i++) {
          seatsMap[i + 1] = {
            rollNumber: roomStudents[i].rollNumber,
            deptCode: roomStudents[i].deptCode,
            semester: roomStudents[i].semester,
          };
        }
      }

      const finalSeats: RoomAllocationSeat[] = [];
      for (let i = 1; i <= standardBenches; i++) {
        const st = seatsMap[i];
        finalSeats.push({
          seatNo: i,
          rollNumber: st ? st.rollNumber : '',
          deptCode: st ? st.deptCode : '',
          semester: st ? st.semester : 0,
          deptCodeB: st ? st.deptCodeB || '' : '',
          semesterB: st ? st.semesterB || 0 : 0,
        });
      }

      const builtRoom = recomputeRoomFromSeats(
        {
          roomNo: room.roomNo,
          capacity: allowedStudentsInRoom,
          branchSummary: '',
          seats: finalSeats,
        },
        students
      );
      allocationResults.push(builtRoom);
    }

    const notices: string[] = [];
    if (cappedRooms.length > 0) {
      notices.push(
        `Standard 26 benches allow up to ${physicalMaxStudents} students per room (${isInternal ? '2/bench' : '1/bench'}). Adjusted: ${cappedRooms.join(', ')}.`
      );
    }
    if (studentIdx < interleavedStudents.length) {
      const remaining = interleavedStudents.length - studentIdx;
      notices.push(
        `Allocated ${studentIdx} students across ${allocationResults.length} rooms. ${remaining} students could not be seated — add more rooms or increase room capacity.`
      );
    }
    if (notices.length > 0) {
      setGenerationNotice(notices.join(' '));
    }

    setGeneratedRooms(allocationResults);

    await persistAllocationNow({
      examMonthYear,
      examDate,
      examSession,
      examType,
      examTime,
      roomListInput,
      rooms: allocationResults,
    });
  };

  const updateSeatRollNumber = (roomNo: string, seatNo: number | string, newRoll: string) => {
    if (!generatedRooms) return;
    const cleaned = newRoll.toUpperCase().replace(/^\s+/, '').trim();
    const updatedRooms = generatedRooms.map((rm) => {
      if (rm.roomNo !== roomNo) return rm;
      let foundSeat = false;
      const updatedSeats = rm.seats.map((seat) => {
        if (Number(seat.seatNo) === Number(seatNo)) {
          foundSeat = true;
          // Clear stale fallback dept/sem so recomputeRoomFromSeats resolves the newly typed register number
          return { ...seat, rollNumber: cleaned === '-' ? '' : cleaned, deptCode: '', semester: 0, deptCodeB: '', semesterB: 0 };
        }
        return seat;
      });
      if (!foundSeat) {
        updatedSeats.push({
          seatNo: Number(seatNo),
          rollNumber: cleaned === '-' ? '' : cleaned,
          deptCode: '',
          semester: 0,
          deptCodeB: '',
          semesterB: 0,
        });
      }
      return recomputeRoomFromSeats({ ...rm, seats: updatedSeats }, students);
    });
    setGeneratedRooms(updatedRooms);
    persistAllocationDebounced({
      examMonthYear,
      examDate,
      examSession,
      examType,
      examTime,
      roomListInput,
      rooms: updatedRooms,
    });
  };

  const updateInternalBenchSeat = (roomNo: string, benchNo: number, seatPosition: 'A' | 'B', newVal: string) => {
    if (!generatedRooms) return;
    const cleanedVal = newVal.trim().toUpperCase();
    const updatedRooms = generatedRooms.map((rm) => {
      if (rm.roomNo !== roomNo) return rm;
      let foundSeat = false;
      const updatedSeats = rm.seats.map((seat) => {
        if (Number(seat.seatNo) === benchNo) {
          foundSeat = true;
          const { a: curA, b: curB } = extractSeatSlots(seat.rollNumber);
          const nextA = seatPosition === 'A' ? (cleanedVal === '-' ? '' : cleanedVal) : curA;
          const nextB = seatPosition === 'B' ? (cleanedVal === '-' ? '' : cleanedVal) : curB;
          let combined = '';
          if (nextA && nextB) combined = `${nextA} / ${nextB}`;
          else if (nextA) combined = nextA;
          else if (nextB) combined = `- / ${nextB}`;
          return {
            ...seat,
            rollNumber: combined,
            deptCode: seatPosition === 'A' ? '' : seat.deptCode,
            semester: seatPosition === 'A' ? 0 : seat.semester,
            deptCodeB: seatPosition === 'B' ? '' : seat.deptCodeB,
            semesterB: seatPosition === 'B' ? 0 : seat.semesterB,
          };
        }
        return seat;
      });
      if (!foundSeat) {
        const cleanSlot = cleanedVal === '-' ? '' : cleanedVal;
        const combined = seatPosition === 'A' ? cleanSlot : cleanSlot ? `- / ${cleanSlot}` : '';
        updatedSeats.push({
          seatNo: benchNo,
          rollNumber: combined,
          deptCode: '',
          semester: 0,
          deptCodeB: '',
          semesterB: 0,
        });
      }
      return recomputeRoomFromSeats({ ...rm, seats: updatedSeats }, students);
    });
    setGeneratedRooms(updatedRooms);
    persistAllocationDebounced({
      examMonthYear,
      examDate,
      examSession,
      examType,
      examTime,
      roomListInput,
      rooms: updatedRooms,
    });
  };

  const updateRoomInvigilator = (roomNo: string, invName: string) => {
    if (!generatedRooms) return;
    const updatedRooms = generatedRooms.map((rm) => {
      if (rm.roomNo === roomNo) {
        return { ...rm, invigilatorName: invName };
      }
      return rm;
    });
    setGeneratedRooms(updatedRooms);
    persistAllocationDebounced({
      examMonthYear,
      examDate,
      examSession,
      examType,
      examTime,
      roomListInput,
      rooms: updatedRooms,
    });
  };

  // Persist exam header metadata edits (date, time, session, month/year, type) when rooms exist
  const persistMetadataIfRoomsExist = (overrides: {
    examType?: string;
    examMonthYear?: string;
    examDate?: string;
    examSession?: 'FN' | 'AN';
    examTime?: string;
    roomListInput?: string;
  }) => {
    if (!generatedRooms || generatedRooms.length === 0) return;
    const nextMonthYear = (overrides.examMonthYear ?? examMonthYear).trim();
    const nextDate = (overrides.examDate ?? examDate).trim();
    if (!nextMonthYear || !nextDate) return;
    persistAllocationDebounced({
      examMonthYear: nextMonthYear,
      examDate: nextDate,
      examSession: overrides.examSession ?? examSession,
      examType: overrides.examType ?? examType,
      examTime: overrides.examTime ?? examTime,
      roomListInput: overrides.roomListInput ?? roomListInput,
      rooms: generatedRooms,
    });
  };

  // Render one room's official A4 Landscape PDF page with vertically expanded table filling the A4 sheet
  const renderRoomPdfPage = (
    pdf: jsPDF,
    room: RoomAllocationResult,
    isInternal: boolean,
    headerConfig: { title1: string; centreLabel: string; isInternal: boolean }
  ) => {
    pdf.setFont('times', 'bold');
    pdf.setFontSize(14);
    pdf.text(headerConfig.title1, 148.5, 14, { align: 'center' });
    pdf.setFontSize(11.5);
    pdf.text(headerConfig.centreLabel, 148.5, 20.5, { align: 'center' });
    pdf.setFontSize(12);
    pdf.text('SEATING ARRANGEMENT', 148.5, 27, { align: 'center' });
    const titleWidth = pdf.getTextWidth('SEATING ARRANGEMENT');
    pdf.setLineWidth(0.35);
    pdf.line(148.5 - titleWidth / 2, 28.2, 148.5 + titleWidth / 2, 28.2);

    const totalStudentsInRoom = getRoomStudentCount(room, isInternal);
    const liveBranchSummary = recomputeRoomFromSeats(room, students).branchSummary;
    const roomDeptStyles = buildRoomDeptStyles(room, students);
    pdf.setFontSize(10.5);
    pdf.setFont('times', 'bold');
    pdf.text(`DATE & SESSION : ${examDate} - ${examSession}`, 14, 36);
    pdf.text(`TIME : ${examTime}`, 14, 43);
    pdf.text(`INVIGILATOR : ${room.invigilatorName || 'Not Assigned'}`, 14, 50);

    pdf.text(`ROOM NO : ${room.roomNo}`, 158, 36);
    pdf.text('BRANCH :', 158, 43);
    pdf.setFont('times', 'normal');
    pdf.setFontSize(10);
    const branchLines = pdf.splitTextToSize(liveBranchSummary, 104);
    pdf.text(branchLines, 179, 43);

    const branchBottomY = 43 + branchLines.length * 4.5;
    pdf.setFont('times', 'bold');
    pdf.setFontSize(10.5);
    pdf.text(`TOTAL STUDENTS : ${totalStudentsInRoom}`, 158, branchBottomY + 2.5);

    const startY = Math.max(58, branchBottomY + 7.5);
    const headerMinHeight = 13;
    const targetTableBottomY = 184; // Leaves 26mm at bottom of 210mm A4 landscape for legend & signature
    const regFontSize = isInternal ? 12.5 : 14;

    const drawDeptDecorationInCell = (
      rollText: string,
      deptStyle: DeptHighlightStyle,
      cellX: number,
      cellY: number,
      cellW: number,
      cellH: number,
      fontPt: number
    ) => {
      if (!deptStyle.underline && !deptStyle.doubleUnderline && !deptStyle.innerBox) return;
      pdf.setFont('times', deptStyle.pdfFontStyle);
      pdf.setFontSize(fontPt);
      const textW = Math.min(pdf.getTextWidth(rollText), cellW - 2);
      const centerX = cellX + cellW / 2;
      const centerY = cellY + cellH / 2;
      const lineY = centerY + (fontPt >= 13.5 ? 2.4 : 2.1);

      pdf.setDrawColor(deptStyle.pdfTextRgb[0], deptStyle.pdfTextRgb[1], deptStyle.pdfTextRgb[2]);
      if (deptStyle.underline) {
        pdf.setLineWidth(0.45);
        pdf.line(centerX - textW / 2, lineY, centerX + textW / 2, lineY);
      } else if (deptStyle.doubleUnderline) {
        pdf.setLineWidth(0.32);
        pdf.line(centerX - textW / 2, lineY, centerX + textW / 2, lineY);
        pdf.line(centerX - textW / 2, lineY + 0.9, centerX + textW / 2, lineY + 0.9);
      } else if (deptStyle.innerBox) {
        pdf.setLineWidth(0.35);
        const boxPadX = 1.4;
        const boxH = fontPt >= 13.5 ? 6.8 : 6.0;
        pdf.rect(centerX - textW / 2 - boxPadX, centerY - boxH / 2, textW + boxPadX * 2, boxH);
      }
      pdf.setDrawColor(0, 0, 0);
    };

    if (isInternal) {
      const internalRows = buildInternalExamRows(room);
      const cellVal = (bench: number | string, roll: string) =>
        bench === '' ? '' : roll || '-';
      const body = internalRows.map((r) => [
        r.b1 !== '' ? String(r.b1) : '', cellVal(r.b1, r.r1a), cellVal(r.b1, r.r1b),
        r.b2 !== '' ? String(r.b2) : '', cellVal(r.b2, r.r2a), cellVal(r.b2, r.r2b),
        r.b3 !== '' ? String(r.b3) : '', cellVal(r.b3, r.r3a), cellVal(r.b3, r.r3b),
        r.b4 !== '' ? String(r.b4) : '', cellVal(r.b4, r.r4a), cellVal(r.b4, r.r4b),
      ]);

      const availableBodyHeight = Math.max(60, targetTableBottomY - startY - headerMinHeight);
      const bodyRowMinHeight = Math.min(
        22,
        Math.max(10, Math.floor((availableBodyHeight / Math.max(body.length, 1)) * 10) / 10)
      );

      autoTable(pdf, {
        startY,
        margin: { left: 7, right: 7, bottom: 10 },
        head: [[
          'Bench', 'Reg No (A)', 'Reg No (B)',
          'Bench', 'Reg No (A)', 'Reg No (B)',
          'Bench', 'Reg No (A)', 'Reg No (B)',
          'Bench', 'Reg No (A)', 'Reg No (B)'
        ]],
        body,
        theme: 'grid',
        styles: {
          font: 'times',
          fontSize: 10,
          cellPadding: { top: 2, bottom: 2, left: 0.6, right: 0.6 },
          minCellHeight: bodyRowMinHeight,
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.2,
          valign: 'middle',
          halign: 'center',
        },
        headStyles: {
          fillColor: [230, 240, 255],
          textColor: [0, 0, 0],
          fontStyle: 'bold',
          fontSize: 9.5,
          minCellHeight: headerMinHeight,
          halign: 'center',
          valign: 'middle',
        },
        columnStyles: {
          0: { cellWidth: 8.2 },
          1: { cellWidth: 31.2 },
          2: { cellWidth: 31.2 },
          3: { cellWidth: 8.2 },
          4: { cellWidth: 31.2 },
          5: { cellWidth: 31.2 },
          6: { cellWidth: 8.2 },
          7: { cellWidth: 31.2 },
          8: { cellWidth: 31.2 },
          9: { cellWidth: 8.2 },
          10: { cellWidth: 31.2 },
          11: { cellWidth: 31.2 },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index % 3 !== 0) {
            data.cell.styles.fontSize = regFontSize;
            const rollText = String(data.cell.raw || '').trim().toUpperCase();
            const deptStyle = roomDeptStyles.getStyleForRoll(rollText);
            if (deptStyle) {
              data.cell.styles.fontStyle = deptStyle.pdfFontStyle;
              data.cell.styles.textColor = deptStyle.pdfTextRgb;
              if (deptStyle.pdfFillRgb) {
                data.cell.styles.fillColor = deptStyle.pdfFillRgb;
              }
            }
          }
        },
        didDrawCell: (data) => {
          if (data.section === 'body' && data.column.index % 3 !== 0) {
            const rollText = String(data.cell.raw || '').trim().toUpperCase();
            const deptStyle = roomDeptStyles.getStyleForRoll(rollText);
            if (deptStyle) {
              drawDeptDecorationInCell(
                rollText,
                deptStyle,
                data.cell.x,
                data.cell.y,
                data.cell.width,
                data.cell.height,
                regFontSize
              );
            }
          }
        },
      });
    } else {
      const gridRows = buildSerpentineRows(room);
      const body = gridRows.map((row) => [
        row.s1 !== '' ? String(row.s1) : '',
        row.r1,
        row.s2 !== '' ? String(row.s2) : '',
        row.r2,
        row.s3 !== '' ? String(row.s3) : '',
        row.r3,
        row.s4 !== '' ? String(row.s4) : '',
        row.r4,
      ]);

      const availableBodyHeight = Math.max(60, targetTableBottomY - startY - headerMinHeight);
      const bodyRowMinHeight = Math.min(
        22,
        Math.max(10, Math.floor((availableBodyHeight / Math.max(body.length, 1)) * 10) / 10)
      );

      autoTable(pdf, {
        startY,
        margin: { left: 14, right: 14, bottom: 10 },
        head: [['Seat No', 'Register No', 'Seat No', 'Register No', 'Seat No', 'Register No', 'Seat No', 'Register No']],
        body,
        theme: 'grid',
        styles: {
          font: 'times',
          fontSize: 11.5,
          cellPadding: { top: 2.5, bottom: 2.5, left: 2, right: 2 },
          minCellHeight: bodyRowMinHeight,
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.25,
          valign: 'middle',
          halign: 'center',
        },
        headStyles: {
          fillColor: [242, 244, 248],
          textColor: [0, 0, 0],
          fontStyle: 'bold',
          fontSize: 11,
          minCellHeight: headerMinHeight,
          halign: 'center',
          valign: 'middle',
          lineWidth: 0.25,
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 12 },
          1: { halign: 'center', cellWidth: 55 },
          2: { halign: 'center', cellWidth: 12 },
          3: { halign: 'center', cellWidth: 55 },
          4: { halign: 'center', cellWidth: 12 },
          5: { halign: 'center', cellWidth: 55 },
          6: { halign: 'center', cellWidth: 12 },
          7: { halign: 'center', cellWidth: 55 },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index % 2 === 1) {
            data.cell.styles.fontSize = regFontSize;
            const rollText = String(data.cell.raw || '').trim().toUpperCase();
            const deptStyle = roomDeptStyles.getStyleForRoll(rollText);
            if (deptStyle) {
              data.cell.styles.fontStyle = deptStyle.pdfFontStyle;
              data.cell.styles.textColor = deptStyle.pdfTextRgb;
              if (deptStyle.pdfFillRgb) {
                data.cell.styles.fillColor = deptStyle.pdfFillRgb;
              }
            }
          }
        },
        didDrawCell: (data) => {
          if (data.section === 'body' && data.column.index % 2 === 1) {
            const rollText = String(data.cell.raw || '').trim().toUpperCase();
            const deptStyle = roomDeptStyles.getStyleForRoll(rollText);
            if (deptStyle) {
              drawDeptDecorationInCell(
                rollText,
                deptStyle,
                data.cell.x,
                data.cell.y,
                data.cell.width,
                data.cell.height,
                regFontSize
              );
            }
          }
        },
      });
    }

    const finalY = (pdf as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 184;
    const footerY = Math.min(198, finalY + 13);

    // Compact Department Highlight Legend on bottom-left when multiple departments share the room
    if (roomDeptStyles.entries.length >= 2) {
      let curX = isInternal ? 7 : 14;
      const maxLegendX = 226;
      pdf.setFont('times', 'bold');
      pdf.setFontSize(9.5);
      pdf.setTextColor(0, 0, 0);
      pdf.text('DEPT KEY:', curX, footerY);
      curX += pdf.getTextWidth('DEPT KEY:') + 3;

      for (const item of roomDeptStyles.entries) {
        const tagText = `${item.dept} (${item.count})`;
        pdf.setFont('times', item.style.pdfFontStyle);
        pdf.setFontSize(9.5);
        const textW = pdf.getTextWidth(tagText);
        const boxW = textW + 5;
        if (curX + boxW > maxLegendX) break;

        const boxH = 6.2;
        const boxY = footerY - 4.4;
        if (item.style.pdfFillRgb) {
          pdf.setFillColor(item.style.pdfFillRgb[0], item.style.pdfFillRgb[1], item.style.pdfFillRgb[2]);
          pdf.setDrawColor(120, 120, 120);
          pdf.setLineWidth(0.2);
          pdf.rect(curX, boxY, boxW, boxH, 'FD');
        } else {
          pdf.setDrawColor(140, 140, 140);
          pdf.setLineWidth(0.2);
          pdf.rect(curX, boxY, boxW, boxH, 'S');
        }

        pdf.setTextColor(item.style.pdfTextRgb[0], item.style.pdfTextRgb[1], item.style.pdfTextRgb[2]);
        pdf.text(tagText, curX + 2.5, footerY);

        pdf.setDrawColor(item.style.pdfTextRgb[0], item.style.pdfTextRgb[1], item.style.pdfTextRgb[2]);
        if (item.style.underline) {
          pdf.setLineWidth(0.4);
          pdf.line(curX + 2.5, footerY + 0.8, curX + 2.5 + textW, footerY + 0.8);
        } else if (item.style.doubleUnderline) {
          pdf.setLineWidth(0.3);
          pdf.line(curX + 2.5, footerY + 0.7, curX + 2.5 + textW, footerY + 0.7);
          pdf.line(curX + 2.5, footerY + 1.35, curX + 2.5 + textW, footerY + 1.35);
        } else if (item.style.innerBox) {
          pdf.setLineWidth(0.35);
          pdf.rect(curX + 1.1, boxY + 0.7, boxW - 2.2, boxH - 1.4, 'S');
        }

        curX += boxW + 2.5;
      }
      pdf.setTextColor(0, 0, 0);
      pdf.setDrawColor(0, 0, 0);
    }

    pdf.setFont('times', 'bold');
    pdf.setFontSize(11);
    pdf.text('CHIEF SUPERINTENDENT', isInternal ? 290 : 283, footerY, { align: 'right' });
  };

  // Build one room's styled Excel worksheet as a single unified table sized to fill A4 Landscape
  const buildRoomWorksheet = (
    room: RoomAllocationResult,
    isInternal: boolean,
    headerConfig: { title1: string; centreLabel: string; isInternal: boolean }
  ) => {
    const totalCols = isInternal ? 12 : 8;
    const rightMetaStart = totalCols / 2;
    const chiefMergeSpan = isInternal ? 3 : 2;
    const totalStudentsInRoom = getRoomStudentCount(room, isInternal);
    const liveBranchSummary = recomputeRoomFromSeats(room, students).branchSummary;
    const roomDeptStyles = buildRoomDeptStyles(room, students);
    const emptyRow = Array(totalCols).fill('');

    const makeMetaRow = (leftText: string, rightText: string) => {
      const row = Array(totalCols).fill('');
      row[0] = leftText;
      row[rightMetaStart] = rightText;
      return row;
    };

    const wsData: string[][] = [
      [headerConfig.title1, ...Array(totalCols - 1).fill('')],
      [headerConfig.centreLabel, ...Array(totalCols - 1).fill('')],
      ['SEATING ARRANGEMENT', ...Array(totalCols - 1).fill('')],
      emptyRow,
      makeMetaRow(`DATE & SESSION : ${examDate} - ${examSession}`, `ROOM NO : ${room.roomNo}`),
      makeMetaRow(`TIME : ${examTime}`, `BRANCH : ${liveBranchSummary}`),
      makeMetaRow(`INVIGILATOR : ${room.invigilatorName || 'Not Assigned'}`, `TOTAL STUDENTS : ${totalStudentsInRoom}`),
      emptyRow,
    ];

    const headerRowIdx = 8;
    if (isInternal) {
      wsData.push([
        'Bench', 'Reg No (A)', 'Reg No (B)',
        'Bench', 'Reg No (A)', 'Reg No (B)',
        'Bench', 'Reg No (A)', 'Reg No (B)',
        'Bench', 'Reg No (A)', 'Reg No (B)',
      ]);
      const internalRows = buildInternalExamRows(room);
      const cellVal = (bench: number | string, roll: string) =>
        bench === '' ? '' : roll || '-';
      for (const r of internalRows) {
        wsData.push([
          r.b1 !== '' ? String(r.b1) : '', cellVal(r.b1, r.r1a), cellVal(r.b1, r.r1b),
          r.b2 !== '' ? String(r.b2) : '', cellVal(r.b2, r.r2a), cellVal(r.b2, r.r2b),
          r.b3 !== '' ? String(r.b3) : '', cellVal(r.b3, r.r3a), cellVal(r.b3, r.r3b),
          r.b4 !== '' ? String(r.b4) : '', cellVal(r.b4, r.r4a), cellVal(r.b4, r.r4b),
        ]);
      }
    } else {
      wsData.push([
        'Seat No', 'Register No',
        'Seat No', 'Register No',
        'Seat No', 'Register No',
        'Seat No', 'Register No',
      ]);
      const gridRows = buildSerpentineRows(room);
      for (const row of gridRows) {
        wsData.push([
          row.s1 !== '' ? String(row.s1) : '', row.r1,
          row.s2 !== '' ? String(row.s2) : '', row.r2,
          row.s3 !== '' ? String(row.s3) : '', row.r3,
          row.s4 !== '' ? String(row.s4) : '', row.r4,
        ]);
      }
    }

    const bodyEndRowIdx = wsData.length - 1;
    const chiefRow = Array(totalCols).fill('');
    chiefRow[totalCols - chiefMergeSpan] = 'CHIEF SUPERINTENDENT';

    // Populate bottom-left Department Key cells on footer row when multiple departments share the room
    const footerLegendCols = new Map<number, DeptHighlightStyle>();
    if (roomDeptStyles.entries.length >= 2) {
      chiefRow[0] = 'DEPT KEY:';
      const maxKeyCols = totalCols - chiefMergeSpan - 1;
      roomDeptStyles.entries.slice(0, maxKeyCols).forEach((entry, idx) => {
        const colIdx = idx + 1;
        chiefRow[colIdx] = `${entry.dept} (${entry.count})`;
        footerLegendCols.set(colIdx, entry.style);
      });
    }

    wsData.push(emptyRow, chiefRow);

    const ws = XLSX.utils.aoa_to_sheet(wsData);

    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: totalCols - 1 } },
      { s: { r: 2, c: 0 }, e: { r: 2, c: totalCols - 1 } },
      { s: { r: 4, c: 0 }, e: { r: 4, c: rightMetaStart - 1 } },
      { s: { r: 4, c: rightMetaStart }, e: { r: 4, c: totalCols - 1 } },
      { s: { r: 5, c: 0 }, e: { r: 5, c: rightMetaStart - 1 } },
      { s: { r: 5, c: rightMetaStart }, e: { r: 5, c: totalCols - 1 } },
      { s: { r: 6, c: 0 }, e: { r: 6, c: rightMetaStart - 1 } },
      { s: { r: 6, c: rightMetaStart }, e: { r: 6, c: totalCols - 1 } },
      { s: { r: wsData.length - 1, c: totalCols - chiefMergeSpan }, e: { r: wsData.length - 1, c: totalCols - 1 } },
    ];

    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:A1');
    for (let R = range.s.r; R <= range.e.r; ++R) {
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
        if (!ws[cellAddress]) continue;

        ws[cellAddress].s = {
          font: { name: 'Times New Roman', sz: isInternal ? 10.5 : 11.5 },
          alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        };

        // Title rows
        if (R < 3) {
          ws[cellAddress].s = {
            font: {
              name: 'Times New Roman',
              sz: R === 0 ? (isInternal ? 12 : 13) : R === 1 ? (isInternal ? 10.5 : 11.5) : (isInternal ? 11 : 12),
              bold: true,
              underline: R === 2,
            },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
          };
        }

        // Metadata rows
        if (R >= 4 && R <= 6) {
          ws[cellAddress].s = {
            font: { name: 'Times New Roman', sz: isInternal ? 9.5 : 10, bold: true },
            alignment: { horizontal: 'left', vertical: 'center', wrapText: true },
          };
        }

        // Unified Singular Table Header row
        if (R === headerRowIdx) {
          ws[cellAddress].s = {
            font: { name: 'Times New Roman', sz: isInternal ? 10 : 11, bold: true },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
            fill: { fgColor: { rgb: isInternal ? 'E6F0FF' : 'F2F4F8' } },
            border: {
              top: { style: 'medium', color: { rgb: '000000' } },
              bottom: { style: 'medium', color: { rgb: '000000' } },
              left: { style: C === 0 ? 'medium' : 'thin', color: { rgb: '000000' } },
              right: { style: C === totalCols - 1 ? 'medium' : 'thin', color: { rgb: '000000' } },
            },
          };
        }

        // Unified Singular Table Body rows (14pt / 12.5pt Register Numbers with per-department highlights)
        if (R > headerRowIdx && R <= bodyEndRowIdx) {
          const isRegNoCol = isInternal ? C % 3 !== 0 : C % 2 === 1;
          const rawVal = String(ws[cellAddress].v || '').trim().toUpperCase();
          const deptStyle = isRegNoCol ? roomDeptStyles.getStyleForRoll(rawVal) : null;

          ws[cellAddress].s = {
            font: {
              name: 'Times New Roman',
              sz: isRegNoCol ? (isInternal ? 12.5 : 14) : isInternal ? 10.5 : 11.5,
              bold: deptStyle ? deptStyle.excelBold : !isRegNoCol,
              italic: deptStyle ? deptStyle.excelItalic : false,
              underline: deptStyle ? deptStyle.excelUnderline : false,
              color: { rgb: deptStyle ? deptStyle.excelTextRgb : '000000' },
            },
            ...(deptStyle?.excelFillRgb ? { fill: { fgColor: { rgb: deptStyle.excelFillRgb } } } : {}),
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
            border: {
              top: { style: 'thin', color: { rgb: '000000' } },
              bottom: { style: R === bodyEndRowIdx ? 'medium' : 'thin', color: { rgb: '000000' } },
              left: { style: C === 0 ? 'medium' : 'thin', color: { rgb: '000000' } },
              right: { style: C === totalCols - 1 ? 'medium' : 'thin', color: { rgb: '000000' } },
            },
          };
        }

        // Footer row: DEPT KEY cells on left + CHIEF SUPERINTENDENT on right
        if (R === wsData.length - 1) {
          if (C >= totalCols - chiefMergeSpan) {
            ws[cellAddress].s = {
              font: { name: 'Times New Roman', sz: isInternal ? 10 : 11, bold: true },
              alignment: { horizontal: 'right', vertical: 'center', wrapText: true },
            };
          } else if (C === 0 && roomDeptStyles.entries.length >= 2) {
            ws[cellAddress].s = {
              font: { name: 'Times New Roman', sz: 9.5, bold: true },
              alignment: { horizontal: 'left', vertical: 'center', wrapText: true },
            };
          } else if (footerLegendCols.has(C)) {
            const st = footerLegendCols.get(C)!;
            ws[cellAddress].s = {
              font: {
                name: 'Times New Roman',
                sz: 9.5,
                bold: st.excelBold,
                italic: st.excelItalic,
                underline: st.excelUnderline,
                color: { rgb: st.excelTextRgb },
              },
              ...(st.excelFillRgb ? { fill: { fgColor: { rgb: st.excelFillRgb } } } : {}),
              alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
              border: {
                top: { style: 'thin', color: { rgb: '666666' } },
                bottom: { style: 'thin', color: { rgb: '666666' } },
                left: { style: 'thin', color: { rgb: '666666' } },
                right: { style: 'thin', color: { rgb: '666666' } },
              },
            };
          }
        }
      }
    }

    // Dynamic vertical row heights to fill full A4 Landscape height (~535pt out of 559pt printable area)
    const branchRowHpt = liveBranchSummary.length > 48 ? 30 : 22;
    const headerRowHpt = 32;
    const footerGapHpt = 24;
    const chiefRowHpt = 24;
    const nonBodyTotalHpt = 24 + 20 + 20 + 8 + 20 + branchRowHpt + 20 + 10 + headerRowHpt + footerGapHpt + chiefRowHpt;
    const bodyRowCount = Math.max(1, bodyEndRowIdx - headerRowIdx);
    const availableBodyHpt = Math.max(180, 535 - nonBodyTotalHpt);
    const bodyRowHpt = Math.min(52, Math.max(24, Math.floor(availableBodyHpt / bodyRowCount)));

    const wsRows: { hpt?: number }[] = [];
    wsRows[0] = { hpt: 24 };
    wsRows[1] = { hpt: 20 };
    wsRows[2] = { hpt: 20 };
    wsRows[3] = { hpt: 8 };
    wsRows[4] = { hpt: 20 };
    wsRows[5] = { hpt: branchRowHpt };
    wsRows[6] = { hpt: 20 };
    wsRows[7] = { hpt: 10 };
    wsRows[8] = { hpt: headerRowHpt };
    for (let r = 9; r <= bodyEndRowIdx; r++) {
      wsRows[r] = { hpt: bodyRowHpt };
    }
    wsRows[wsData.length - 2] = { hpt: footerGapHpt };
    wsRows[wsData.length - 1] = { hpt: chiefRowHpt };
    ws['!rows'] = wsRows;

    ws['!margins'] = {
      left: 0.25,
      right: 0.25,
      top: 0.25,
      bottom: 0.25,
      header: 0.1,
      footer: 0.1,
    };

    ws['!cols'] = isInternal
      ? [
          { wch: 7 }, { wch: 17.5 }, { wch: 17.5 },
          { wch: 7 }, { wch: 17.5 }, { wch: 17.5 },
          { wch: 7 }, { wch: 17.5 }, { wch: 17.5 },
          { wch: 7 }, { wch: 17.5 }, { wch: 17.5 },
        ]
      : [
          { wch: 10 }, { wch: 24 },
          { wch: 10 }, { wch: 24 },
          { wch: 10 }, { wch: 24 },
          { wch: 10 }, { wch: 24 },
        ];

    return ws;
  };

  // Render Master Front Page Summary (all rooms) on Page 1 of All Rooms PDF
  const renderFrontPagePdf = (
    pdf: jsPDF,
    rooms: RoomAllocationResult[],
    isInternal: boolean
  ) => {
    const frontExamTitle = getFrontPageExamTitle(examType, examDate, examMonthYear);
    const summary = buildFrontPageSummary(rooms, isInternal, students);

    pdf.setFont('times', 'bold');
    pdf.setFontSize(14);
    pdf.text('JAYA SAKTHI ENGINEERING COLLEGE', 148.5, 16, { align: 'center' });
    pdf.setFontSize(12.5);
    pdf.text('STUDENTS SEATING ARRANGEMENT', 148.5, 23, { align: 'center' });
    pdf.setFontSize(12);
    pdf.text(frontExamTitle, 148.5, 30, { align: 'center' });

    pdf.setFontSize(11);
    pdf.text('EXAM TIME', 14, 38);
    pdf.text(`${examSession}: ${examTime}`, 44, 38);
    pdf.text(`DATE & SESSION : ${examDate} - ${examSession}`, 283, 38, { align: 'right' });

    type PdfCellInput =
      | string
      | {
          content: string;
          rowSpan?: number;
          colSpan?: number;
          styles?: {
            fontStyle?: 'normal' | 'bold' | 'italic' | 'bolditalic';
            halign?: 'left' | 'center' | 'right';
            valign?: 'top' | 'middle' | 'bottom';
            cellPadding?: { top: number; bottom: number; left: number; right: number };
          };
        };

    const body: PdfCellInput[][] = [];
    for (const rm of summary.rooms) {
      rm.entries.forEach((entry, idx) => {
        const row: PdfCellInput[] = [];
        if (idx === 0) {
          row.push({
            content: rm.roomNo,
            rowSpan: rm.entries.length,
            styles: { fontStyle: 'bold', halign: 'center', valign: 'middle' },
          });
        }
        row.push(
          { content: entry.dept, styles: { fontStyle: 'bold', halign: 'center', valign: 'middle' } },
          { content: entry.yearSem, styles: { fontStyle: 'bold', halign: 'center', valign: 'middle' } },
          { content: entry.regRange, styles: { fontStyle: 'normal', halign: 'center', valign: 'middle' } },
          { content: String(entry.strength), styles: { fontStyle: 'bold', halign: 'center', valign: 'middle' } }
        );
        body.push(row);
      });
    }

    body.push([
      {
        content: 'GRAND TOTAL',
        colSpan: 4,
        styles: {
          fontStyle: 'bold',
          halign: 'right',
          valign: 'middle',
          cellPadding: { top: 3, bottom: 3, left: 3, right: 6 },
        },
      },
      {
        content: String(summary.grandTotal),
        styles: { fontStyle: 'bold', halign: 'center', valign: 'middle' },
      },
    ]);

    const rowHeight = summary.totalEntryRows <= 12 ? 11 : 9;

    autoTable(pdf, {
      startY: 41,
      margin: { left: 14, right: 14, bottom: 18 },
      showHead: 'everyPage',
      head: [['HALL NO', 'DEPT', 'YEAR/ SEM', 'REGISTER NUMBERS', 'STRENGTH']],
      body,
      theme: 'grid',
      styles: {
        font: 'times',
        fontSize: 11,
        cellPadding: { top: 2.5, bottom: 2.5, left: 2.5, right: 2.5 },
        minCellHeight: rowHeight,
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.3,
        valign: 'middle',
        halign: 'center',
      },
      headStyles: {
        fillColor: [255, 255, 255],
        textColor: [0, 0, 0],
        fontStyle: 'bold',
        fontSize: 11,
        minCellHeight: 11,
        halign: 'center',
        valign: 'middle',
        lineColor: [0, 0, 0],
        lineWidth: 0.35,
      },
      columnStyles: {
        0: { cellWidth: 38 },
        1: { cellWidth: 42 },
        2: { cellWidth: 36 },
        3: { cellWidth: 115 },
        4: { cellWidth: 38 },
      },
    });

    const finalY = (pdf as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 180;
    const sigY = finalY + 14;
    pdf.setFont('times', 'bold');
    pdf.setFontSize(11);
    if (sigY <= 198) {
      pdf.text('CHIEF SUPERINTENDENT', 283, sigY, { align: 'right' });
    } else {
      pdf.addPage();
      pdf.text('CHIEF SUPERINTENDENT', 283, 24, { align: 'right' });
    }
  };

  // Build Master Front Page Summary Excel worksheet (Sheet 1 of All Rooms Excel)
  const buildFrontPageWorksheet = (
    rooms: RoomAllocationResult[],
    isInternal: boolean
  ): { ws: XLSXStyle.WorkSheet; totalEntryRows: number } => {
    const frontExamTitle = getFrontPageExamTitle(examType, examDate, examMonthYear);
    const summary = buildFrontPageSummary(rooms, isInternal, students);

    const wsData: string[][] = [
      ['JAYA SAKTHI ENGINEERING COLLEGE', '', '', '', ''],
      ['STUDENTS SEATING ARRANGEMENT', '', '', '', ''],
      [frontExamTitle, '', '', '', ''],
      ['EXAM TIME', `${examSession}: ${examTime}`, '', `DATE & SESSION : ${examDate} - ${examSession}`, ''],
      ['HALL NO', 'DEPT', 'YEAR/ SEM', 'REGISTER NUMBERS', 'STRENGTH'],
    ];

    const merges: XLSXStyle.Range[] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } },
      { s: { r: 2, c: 0 }, e: { r: 2, c: 4 } },
      { s: { r: 3, c: 1 }, e: { r: 3, c: 2 } },
      { s: { r: 3, c: 3 }, e: { r: 3, c: 4 } },
    ];

    const roomSpanMeta: { startRow: number; endRow: number }[] = [];
    for (const rm of summary.rooms) {
      const startRow = wsData.length;
      rm.entries.forEach((entry, idx) => {
        wsData.push([
          idx === 0 ? rm.roomNo : '',
          entry.dept,
          entry.yearSem,
          entry.regRange,
          String(entry.strength),
        ]);
      });
      const endRow = wsData.length - 1;
      roomSpanMeta.push({ startRow, endRow });
      if (endRow > startRow) {
        merges.push({ s: { r: startRow, c: 0 }, e: { r: endRow, c: 0 } });
      }
    }

    const bodyEndRowIdx = wsData.length - 1;
    const grandTotalRowIdx = wsData.length;
    wsData.push(['GRAND TOTAL', '', '', '', String(summary.grandTotal)]);
    merges.push({ s: { r: grandTotalRowIdx, c: 0 }, e: { r: grandTotalRowIdx, c: 3 } });

    const chiefRowIdx = wsData.length + 1;
    wsData.push(['', '', '', '', ''], ['', '', '', 'CHIEF SUPERINTENDENT', '']);
    merges.push({ s: { r: chiefRowIdx, c: 3 }, e: { r: chiefRowIdx, c: 4 } });

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    ws['!merges'] = merges;

    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:E1');
    for (let R = range.s.r; R <= range.e.r; ++R) {
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
        if (!ws[cellAddress]) continue;

        if (R === 0) {
          ws[cellAddress].s = {
            font: { name: 'Times New Roman', sz: 14, bold: true },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
          };
        } else if (R === 1) {
          ws[cellAddress].s = {
            font: { name: 'Times New Roman', sz: 12.5, bold: true },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
          };
        } else if (R === 2) {
          ws[cellAddress].s = {
            font: { name: 'Times New Roman', sz: 12, bold: true },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
          };
        } else if (R === 3) {
          ws[cellAddress].s = {
            font: { name: 'Times New Roman', sz: 11, bold: true },
            alignment: {
              horizontal: C >= 3 ? 'right' : 'left',
              vertical: 'center',
              wrapText: true,
            },
          };
        } else if (R === 4) {
          ws[cellAddress].s = {
            font: { name: 'Times New Roman', sz: 11, bold: true },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
            border: {
              top: { style: 'medium', color: { rgb: '000000' } },
              bottom: { style: 'medium', color: { rgb: '000000' } },
              left: { style: C === 0 ? 'medium' : 'thin', color: { rgb: '000000' } },
              right: { style: C === 4 ? 'medium' : 'thin', color: { rgb: '000000' } },
            },
          };
        } else if (R >= 5 && R <= bodyEndRowIdx) {
          const span = roomSpanMeta.find((s) => R >= s.startRow && R <= s.endRow);
          const isHallCol = C === 0;
          const border: Record<string, { style: string; color: { rgb: string } }> = {
            left: { style: C === 0 ? 'medium' : 'thin', color: { rgb: '000000' } },
            right: { style: C === 4 ? 'medium' : 'thin', color: { rgb: '000000' } },
          };
          if (!isHallCol || !span || R === span.startRow) {
            border.top = { style: 'thin', color: { rgb: '000000' } };
          }
          if (!isHallCol || !span || R === span.endRow) {
            border.bottom = { style: 'thin', color: { rgb: '000000' } };
          }
          ws[cellAddress].s = {
            font: { name: 'Times New Roman', sz: 11, bold: C !== 3 },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
            border,
          };
        } else if (R === grandTotalRowIdx) {
          const border: Record<string, { style: string; color: { rgb: string } }> = {
            top: { style: 'thin', color: { rgb: '000000' } },
            bottom: { style: 'medium', color: { rgb: '000000' } },
          };
          if (C === 0) border.left = { style: 'medium', color: { rgb: '000000' } };
          if (C === 3) border.right = { style: 'thin', color: { rgb: '000000' } };
          if (C === 4) {
            border.left = { style: 'thin', color: { rgb: '000000' } };
            border.right = { style: 'medium', color: { rgb: '000000' } };
          }
          ws[cellAddress].s = {
            font: { name: 'Times New Roman', sz: 11.5, bold: true },
            alignment: {
              horizontal: C === 4 ? 'center' : 'right',
              vertical: 'center',
              wrapText: true,
            },
            border,
          };
        } else if (R === chiefRowIdx) {
          ws[cellAddress].s = {
            font: { name: 'Times New Roman', sz: 11, bold: true },
            alignment: { horizontal: 'right', vertical: 'center', wrapText: true },
          };
        }
      }
    }

    const baseRowHpt = summary.totalEntryRows <= 14 ? 26 : 22;
    const wsRows: { hpt?: number }[] = [];
    wsRows[0] = { hpt: 26 };
    wsRows[1] = { hpt: 22 };
    wsRows[2] = { hpt: 22 };
    wsRows[3] = { hpt: 22 };
    wsRows[4] = { hpt: 28 };
    for (let r = 5; r <= bodyEndRowIdx; r++) {
      const regText = wsData[r]?.[3] || '';
      const wrappedLines = Math.max(1, Math.ceil(regText.length / 42));
      wsRows[r] = { hpt: Math.max(baseRowHpt, wrappedLines * 17 + 9) };
    }
    wsRows[grandTotalRowIdx] = { hpt: 28 };
    wsRows[grandTotalRowIdx + 1] = { hpt: 22 };
    wsRows[chiefRowIdx] = { hpt: 22 };
    ws['!rows'] = wsRows;

    ws['!margins'] = {
      left: 0.3,
      right: 0.3,
      top: 0.3,
      bottom: 0.3,
      header: 0.1,
      footer: 0.1,
    };

    ws['!cols'] = [
      { wch: 16 },
      { wch: 18 },
      { wch: 16 },
      { wch: 46 },
      { wch: 16 },
    ];

    return { ws, totalEntryRows: summary.totalEntryRows };
  };

  // Write XLSX with real OOXML A4 Landscape Fit-to-Page print settings (xlsx-js-style strips !pageSetup)
  const saveWorkbookA4Landscape = (
    wb: XLSXStyle.WorkBook,
    filename: string,
    multiPageSheetNumbers?: Set<number>
  ) => {
    try {
      const cfb = (XLSX as unknown as { CFB?: { read: Function; write: Function } }).CFB;
      if (!cfb) {
        XLSX.writeFile(wb, filename);
        return;
      }
      const raw = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer | Uint8Array;
      const zip = cfb.read(new Uint8Array(raw), { type: 'array' }) as {
        FullPaths: string[];
        FileIndex: { content: Uint8Array | number[]; size: number }[];
      };
      const decoder = new TextDecoder();
      const encoder = new TextEncoder();

      for (let i = 0; i < zip.FullPaths.length; i++) {
        const sheetMatch = zip.FullPaths[i].match(/xl\/worksheets\/sheet(\d+)\.xml$/i);
        if (sheetMatch) {
          const sheetNum = Number(sheetMatch[1]);
          const fitHeight = multiPageSheetNumbers?.has(sheetNum) ? '0' : '1';
          const entry = zip.FileIndex[i];
          let xml = decoder.decode(new Uint8Array(entry.content));
          if (!xml.includes('<sheetPr')) {
            xml = xml.replace(/(<worksheet[^>]*>)/, '$1<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
          }
          if (!xml.includes('<printOptions')) {
            xml = xml.replace(
              /(<pageMargins[^>]*\/>)/,
              '<printOptions horizontalCentered="1" verticalCentered="1"/>$1'
            );
          }
          if (!xml.includes('<pageSetup')) {
            xml = xml.replace(
              /(<pageMargins[^>]*\/>)/,
              `$1<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="${fitHeight}"/>`
            );
          }
          const encoded = encoder.encode(xml);
          entry.content = Array.from(encoded);
          entry.size = encoded.length;
        }
      }

      const patched = cfb.write(zip, { type: 'array', fileType: 'zip' }) as Uint8Array | number[];
      const blob = new Blob([new Uint8Array(patched)], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      XLSX.writeFile(wb, filename);
    }
  };

  const sanitizeSheetName = (prefix: string, roomNo: string) => {
    const clean = (roomNo || 'Room').replace(/[:\\/?*[\]]/g, '_').trim();
    return `${prefix}_${clean}`.slice(0, 31);
  };

  // Single Room PDF Export: Page 1 = Room Front Page, Page 2 = Room Seating Arrangement
  const downloadPdf = (room: RoomAllocationResult) => {
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const isInternal = isInternalExam(examType);
    const headerConfig = getExamHeaderConfig(examType, examMonthYear);
    renderFrontPagePdf(pdf, [room], isInternal);
    pdf.addPage();
    renderRoomPdfPage(pdf, room, isInternal, headerConfig);
    pdf.save(`Seating_Arrangement_Room_${room.roomNo}.pdf`);
  };

  // All Rooms PDF Export: All separate room Front Pages first, followed by all room Seating Sheets
  const downloadAllRoomsPdf = () => {
    if (!generatedRooms || generatedRooms.length === 0) return;
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const isInternal = isInternalExam(examType);
    const headerConfig = getExamHeaderConfig(examType, examMonthYear);

    generatedRooms.forEach((room, index) => {
      if (index > 0) {
        pdf.addPage();
      }
      renderFrontPagePdf(pdf, [room], isInternal);
    });

    generatedRooms.forEach((room) => {
      pdf.addPage();
      renderRoomPdfPage(pdf, room, isInternal, headerConfig);
    });

    pdf.save(`All_Rooms_Seating_Arrangement.pdf`);
    setShowDownloadAllModal(false);
  };

  // All Rooms Excel Export: All separate room Front Page sheets first, followed by all room Seating Sheets
  const downloadAllRoomsExcel = () => {
    if (!generatedRooms || generatedRooms.length === 0) return;
    const wb = XLSX.utils.book_new();
    const headerConfig = getExamHeaderConfig(examType, examMonthYear);
    const isInternal = isInternalExam(examType);

    generatedRooms.forEach((room) => {
      const { ws: frontWs } = buildFrontPageWorksheet([room], isInternal);
      XLSX.utils.book_append_sheet(wb, frontWs, sanitizeSheetName('Front', room.roomNo));
    });

    generatedRooms.forEach((room) => {
      const ws = buildRoomWorksheet(room, isInternal, headerConfig);
      XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName('Room', room.roomNo));
    });

    saveWorkbookA4Landscape(wb, `All_Rooms_Seating_Arrangement.xlsx`);
    setShowDownloadAllModal(false);
  };

  // Single Room Excel Export: Sheet 1 = Room Front Page, Sheet 2 = Room Seating Arrangement
  const downloadExcel = (room: RoomAllocationResult) => {
    const headerConfig = getExamHeaderConfig(examType, examMonthYear);
    const isInternal = isInternalExam(examType);
    const wb = XLSX.utils.book_new();
    const { ws: frontWs } = buildFrontPageWorksheet([room], isInternal);
    XLSX.utils.book_append_sheet(wb, frontWs, sanitizeSheetName('Front', room.roomNo));
    const ws = buildRoomWorksheet(room, isInternal, headerConfig);
    XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName('Room', room.roomNo));
    saveWorkbookA4Landscape(wb, `Seating_Arrangement_Room_${room.roomNo}.xlsx`);
  };

  // Separate Overall Front Page (all rooms combined with overall Grand Total) PDF & Excel exports
  const downloadOverallFrontPagePdf = () => {
    if (!generatedRooms || generatedRooms.length === 0) return;
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const isInternal = isInternalExam(examType);
    renderFrontPagePdf(pdf, generatedRooms, isInternal);
    pdf.save(`Overall_Seating_Front_Page.pdf`);
  };

  const downloadOverallFrontPageExcel = () => {
    if (!generatedRooms || generatedRooms.length === 0) return;
    const wb = XLSX.utils.book_new();
    const isInternal = isInternalExam(examType);
    const { ws, totalEntryRows } = buildFrontPageWorksheet(generatedRooms, isInternal);
    XLSX.utils.book_append_sheet(wb, ws, 'Overall_Front_Page');
    const multiPage = totalEntryRows > 22 ? new Set([1]) : undefined;
    saveWorkbookA4Landscape(wb, `Overall_Seating_Front_Page.xlsx`, multiPage);
  };

  const currentSemesterStudentsAll = students
    .filter(
      (s) =>
        s.deptCode.trim().toUpperCase() === selectedDeptCode.trim().toUpperCase() &&
        Number(s.semester) === selectedSemester
    )
    .sort((a, b) => compareRegisterNumbers(a.rollNumber, b.rollNumber));

  const passedOutYearsInCurrentDept =
    selectedSemester === PASSED_OUT_SEMESTER
      ? Array.from(
          new Set(
            currentSemesterStudentsAll.map((s) => (s.passedOutYear || '').trim() || 'Unspecified')
          )
        ).sort((a, b) => {
          if (a === 'Unspecified') return 1;
          if (b === 'Unspecified') return -1;
          return b.localeCompare(a, undefined, { numeric: true });
        })
      : [];

  const currentSemesterStudents =
    selectedSemester === PASSED_OUT_SEMESTER && passedOutYearFilter !== 'ALL'
      ? currentSemesterStudentsAll.filter(
          (s) => ((s.passedOutYear || '').trim() || 'Unspecified') === passedOutYearFilter
        )
      : currentSemesterStudentsAll;

  // Firebase Auth Gate (required once per browser so Seating data reads/writes directly to Firebase Firestore)
  if (!authReady) {
    return (
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-8 text-center font-['Plus_Jakarta_Sans',sans-serif] my-6 mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <Database className="w-6 h-6 text-slate-700 animate-pulse" />
        </div>
        <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
          Connecting to Firebase Database...
        </h2>
        <p className="text-xs text-slate-500 mt-1.5">
          Checking your authorized database session.
        </p>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden font-['Plus_Jakarta_Sans',sans-serif] my-6 mx-auto">
        <div className="p-5 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-white p-1 rounded-lg">
              <CollegeLogo size={32} />
            </div>
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider">
                JAYA SAKTHI SEATING PORTAL
              </h2>
              <p className="text-[11px] text-slate-300">Firebase Database Access</p>
            </div>
          </div>
          {onSeatingLogout && (
            <button
              type="button"
              onClick={onSeatingLogout}
              className="px-2.5 py-1.5 text-xs font-semibold bg-rose-600/20 hover:bg-rose-600/35 text-rose-200 border border-rose-500/30 rounded-lg transition flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>

        <div className="p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center mx-auto">
            <Database className="w-6 h-6 text-blue-700" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Sign In to Firebase Database
            </h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Sign in once with your authorized Google account. All departments, student roll numbers, and seating allocations are stored directly in Firebase.
            </p>
          </div>

          {firebaseDbError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-start gap-2 text-left">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span className="font-medium leading-snug">{firebaseDbError}</span>
            </div>
          )}

          <button
            type="button"
            disabled={isConnectingFirebase}
            onClick={handleFirebaseSignIn}
            className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold text-xs shadow-md flex items-center justify-center gap-2 transition"
          >
            <Database className="w-4 h-4 text-emerald-400" />
            <span>{isConnectingFirebase ? 'Signing In...' : 'Sign in with Google'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onBackToLogin}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Valuation</span>
          </button>
        </div>
      </div>
    );
  }

  // Seating Management & Generation Dashboard
  const eligibleCount = getEligibleStudents().length;

  return (
    <div className="w-full max-w-5xl bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden font-['Plus_Jakarta_Sans',sans-serif] my-4 mx-auto">
      <div className="p-5 border-b border-slate-100 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="bg-white p-1 rounded-lg">
            <CollegeLogo size={32} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold uppercase tracking-wider">
                JAYA SAKTHI STUDENT SEATING PORTAL
              </h2>
              <span className="text-[10px] font-bold text-amber-300 border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 rounded">
                NAAC A Grade Accredited
              </span>
            </div>
            <p className="text-[11px] text-slate-300">
              Manage Departments, Sem 1-8 &amp; Passed Out / Arrear Students &amp; Auto-Generate Anna University Sheets
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onBackToLogin}
            className="px-3 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 rounded-lg transition text-white flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Valuation</span>
          </button>
          {onSeatingLogout && (
            <button
              type="button"
              onClick={onSeatingLogout}
              title={seatingAdminId ? `Signed in as ${seatingAdminId}. Click to sign out.` : 'Sign out of Seating Portal'}
              className="px-3 py-1.5 text-xs font-semibold bg-rose-600/20 hover:bg-rose-600/35 text-rose-200 border border-rose-500/30 rounded-lg transition flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>

      <div className="px-6 py-3 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveAdminTab('depts')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition flex items-center gap-1.5 ${
              activeAdminTab === 'depts'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Departments & Sem Students ({students.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveAdminTab('generate')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition flex items-center gap-1.5 ${
              activeAdminTab === 'generate'
                ? 'bg-blue-600 text-white shadow-md'
                : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-emerald-300" />
            <span>GENERATE SEATING ARRANGEMENT</span>
          </button>
        </div>

        {activeAdminTab === 'depts' && students.length > 0 && (
          <button
            type="button"
            onClick={requestDeleteAllStudentsGlobal}
            className="px-3 py-2 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-xl transition flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete All Students (Global)</span>
          </button>
        )}
      </div>

      {actionFeedback && (
        <div className="mx-6 mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{actionFeedback}</span>
        </div>
      )}

      {firebaseDbError && (
        <div className="mx-6 mt-4 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2 font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>{firebaseDbError}</span>
          </div>
          {firebasePermissionDenied && (
            <button
              type="button"
              onClick={handleSwitchFirebaseAccount}
              className="px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold rounded-lg transition shrink-0"
            >
              Switch Google Account
            </button>
          )}
        </div>
      )}

      {activeAdminTab === 'generate' ? (
        <div className="p-6 space-y-6">
          <div className="bg-gradient-to-r from-blue-900 to-slate-900 text-white p-6 rounded-2xl shadow-lg">
            <h3 className="text-sm font-extrabold uppercase tracking-wider mb-1 flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-emerald-400" />
              Anna University Exam Seating Arrangement & PDF Generator
            </h3>
            <p className="text-xs text-slate-300">
              Select departments and choose semesters per department, then automatically allocate students using serpentine distribution matching the official Anna University format.
            </p>
          </div>

          {generationNotice && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>{generationNotice}</span>
            </div>
          )}

          <form onSubmit={handleGenerateSeatingArrangement} className="bg-slate-50 p-6 rounded-2xl border border-slate-200 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Exam Type</label>
                <select
                  value={examType}
                  onChange={(e) => {
                    const val = e.target.value;
                    setExamType(val);
                    const nextTime = STANDARD_EXAM_TIMES.has(examTime.trim().toUpperCase())
                      ? getDefaultExamTime(val, examSession)
                      : examTime;
                    if (nextTime !== examTime) setExamTime(nextTime);
                    persistMetadataIfRoomsExist({ examType: val, examTime: nextTime });
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-semibold"
                >
                  <option value="ANNA UNIVERSITY THEORY EXAMINATIONS">ANNA UNIVERSITY THEORY EXAMINATIONS</option>
                  <option value="CAT-1">CAT-1</option>
                  <option value="CAT-2">CAT-2</option>
                  <option value="CAT-3">CAT-3</option>
                  <option value="MODEL-1">MODEL-1</option>
                  <option value="MODEL-2">MODEL-2</option>
                  <option value="MODEL-3">MODEL-3</option>
                  <option value="LAB">LAB</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Exam Month & Year</label>
                <input
                  type="text"
                  required
                  value={examMonthYear}
                  onChange={(e) => {
                    const val = e.target.value;
                    setExamMonthYear(val);
                    persistMetadataIfRoomsExist({ examMonthYear: val });
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Exam Date</label>
                <input
                  type="text"
                  required
                  value={examDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setExamDate(val);
                    persistMetadataIfRoomsExist({ examDate: val });
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Time & Session</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={examTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      setExamTime(val);
                      persistMetadataIfRoomsExist({ examTime: val });
                    }}
                    placeholder="01:30 PM TO 04:30 PM"
                    className="flex-1 min-w-0 px-2.5 py-2 text-xs border border-slate-300 rounded-xl bg-white font-mono"
                  />
                  <select
                    value={examSession}
                    onChange={(e) => {
                      const val = e.target.value as 'FN' | 'AN';
                      setExamSession(val);
                      const nextTime = STANDARD_EXAM_TIMES.has(examTime.trim().toUpperCase())
                        ? getDefaultExamTime(examType, val)
                        : examTime;
                      if (nextTime !== examTime) setExamTime(nextTime);
                      persistMetadataIfRoomsExist({ examSession: val, examTime: nextTime });
                    }}
                    className="w-20 shrink-0 px-2 py-2 text-xs border border-slate-300 rounded-xl bg-white font-semibold"
                  >
                    <option value="FN">FN</option>
                    <option value="AN">AN</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Room Numbers &amp; Student Capacity (Format: Room (Capacity))
              </label>
              <input
                type="text"
                required
                value={roomListInput}
                onChange={(e) => setRoomListInput(e.target.value)}
                placeholder="207 (26), 208 (30), 209 (20)"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-mono"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Every room uses the standard 26 benches. Capacity sets the exact student count added to each room (max 26 for University Exam, max 52 for Internal/CA/Model Exam).
              </p>
            </div>

            {/* 1. Department Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">
                1. Select Departments
              </label>
              <div className="flex flex-wrap gap-2">
                {departments.map((d) => {
                  const isSelected = selectedGenDepts.includes(d.code);
                  const deptTotalStudents = students.filter(
                    (s) => s.deptCode.trim().toUpperCase() === d.code.trim().toUpperCase()
                  ).length;
                  return (
                    <button
                      type="button"
                      key={d.id}
                      onClick={() => {
                        setGenerationNotice('');
                        if (isSelected) {
                          setSelectedGenDepts(selectedGenDepts.filter((c) => c !== d.code));
                          const newMap = { ...selectedDeptSemMap };
                          delete newMap[d.code];
                          setSelectedDeptSemMap(newMap);
                          const newYearsMap = { ...selectedArrearYearsMap };
                          delete newYearsMap[d.code];
                          setSelectedArrearYearsMap(newYearsMap);
                        } else {
                          // Auto-detect semesters that have students in this department, or default empty so admin chooses
                          const populatedSems = Array.from(
                            new Set(
                              students
                                .filter((s) => s.deptCode.trim().toUpperCase() === d.code.trim().toUpperCase())
                                .map((s) => Number(s.semester))
                            )
                          ).sort((a, b) => a - b);

                          setSelectedGenDepts([...selectedGenDepts, d.code]);
                          setSelectedDeptSemMap({
                            ...selectedDeptSemMap,
                            [d.code]: populatedSems.length > 0 ? [populatedSems[0]] : [],
                          });
                        }
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-2 ${
                        isSelected
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                      <span>
                        {d.code} - {d.name}
                      </span>
                      <span
                        className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                          isSelected ? 'bg-white/15 text-slate-200' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {deptTotalStudents}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Choose Semesters for Each Selected Department */}
            {selectedGenDepts.length > 0 && (
              <div className="space-y-4 pt-2">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  2. Choose Semesters / Passed Out (Arrear)
                </label>
                {selectedGenDepts.map((deptCode) => {
                  const assignedSems = selectedDeptSemMap[deptCode] || [];
                  const deptArrearStudents = students.filter(
                    (s) =>
                      s.deptCode.trim().toUpperCase() === deptCode.trim().toUpperCase() &&
                      Number(s.semester) === PASSED_OUT_SEMESTER
                  );
                  const deptArrearYears = Array.from(
                    new Set(deptArrearStudents.map((s) => (s.passedOutYear || '').trim() || 'Unspecified'))
                  ).sort((a, b) => {
                    if (a === 'Unspecified') return 1;
                    if (b === 'Unspecified') return -1;
                    return b.localeCompare(a, undefined, { numeric: true });
                  });
                  const selectedYears = selectedArrearYearsMap[deptCode] || [];
                  const isPassedOutSelected = assignedSems.includes(PASSED_OUT_SEMESTER);

                  return (
                    <div key={deptCode} className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-100 pb-2">
                        <span className="font-extrabold text-xs text-slate-900 uppercase">Department: {deptCode}</span>
                        <span className="text-[11px] font-semibold text-slate-500 font-mono">
                          Selected:{' '}
                          {assignedSems.length > 0
                            ? assignedSems
                                .map((s) =>
                                  s === PASSED_OUT_SEMESTER && selectedYears.length > 0
                                    ? `${formatSemesterLabel(s)} (${selectedYears.join(', ')})`
                                    : formatSemesterLabel(s)
                                )
                                .join(', ')
                            : 'None selected'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_SEMESTERS.map((sem) => {
                          const isAlreadySelected = assignedSems.includes(sem);
                          const isPassedOut = sem === PASSED_OUT_SEMESTER;
                          const semCount = students.filter(
                            (s) =>
                              s.deptCode.trim().toUpperCase() === deptCode.trim().toUpperCase() &&
                              Number(s.semester) === sem
                          ).length;
                          return (
                            <button
                              type="button"
                              key={sem}
                              onClick={() => {
                                setGenerationNotice('');
                                if (isAlreadySelected) {
                                  setSelectedDeptSemMap({
                                    ...selectedDeptSemMap,
                                    [deptCode]: assignedSems.filter((s) => s !== sem),
                                  });
                                  if (isPassedOut) {
                                    const nextYears = { ...selectedArrearYearsMap };
                                    delete nextYears[deptCode];
                                    setSelectedArrearYearsMap(nextYears);
                                  }
                                } else {
                                  setSelectedDeptSemMap({
                                    ...selectedDeptSemMap,
                                    [deptCode]: [...assignedSems, sem].sort((a, b) => a - b),
                                  });
                                }
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition flex items-center gap-1.5 ${
                                isAlreadySelected
                                  ? isPassedOut
                                    ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                                    : 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                  : isPassedOut
                                    ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {isAlreadySelected && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                              <span>{formatSemesterLabel(sem)}</span>
                              <span
                                className={`text-[10px] font-mono tabular-nums ${
                                  isAlreadySelected
                                    ? isPassedOut
                                      ? 'text-amber-100'
                                      : 'text-blue-100'
                                    : isPassedOut
                                      ? 'text-amber-700'
                                      : 'text-slate-400'
                                }`}
                              >
                                ({semCount})
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {isPassedOutSelected && deptArrearYears.length > 0 && (
                        <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-2.5 space-y-1.5">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-900">
                            Passed Out / Arrear Year Filter ({deptCode})
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const next = { ...selectedArrearYearsMap };
                                delete next[deptCode];
                                setSelectedArrearYearsMap(next);
                              }}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition ${
                                selectedYears.length === 0
                                  ? 'bg-amber-700 text-white border-amber-700'
                                  : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100'
                              }`}
                            >
                              All Years ({deptArrearStudents.length})
                            </button>
                            {deptArrearYears.map((yr) => {
                              const active = selectedYears.includes(yr);
                              const yrCount = deptArrearStudents.filter(
                                (s) => ((s.passedOutYear || '').trim() || 'Unspecified') === yr
                              ).length;
                              return (
                                <button
                                  type="button"
                                  key={yr}
                                  onClick={() => {
                                    const nextForDept = active
                                      ? selectedYears.filter((y) => y !== yr)
                                      : [...selectedYears, yr];
                                    setSelectedArrearYearsMap({
                                      ...selectedArrearYearsMap,
                                      [deptCode]: nextForDept,
                                    });
                                  }}
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition font-mono ${
                                    active
                                      ? 'bg-amber-700 text-white border-amber-700'
                                      : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100'
                                  }`}
                                >
                                  {yr} ({yrCount})
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {assignedSems.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {assignedSems.map((sem) => (
                            <span
                              key={sem}
                              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                                sem === PASSED_OUT_SEMESTER
                                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                                  : 'bg-blue-50 text-blue-800 border-blue-200'
                              }`}
                            >
                              <span>
                                {sem === PASSED_OUT_SEMESTER && selectedYears.length > 0
                                  ? `${formatSemesterLabel(sem)} (${selectedYears.join(', ')})`
                                  : formatSemesterLabel(sem)}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setGenerationNotice('');
                                  setSelectedDeptSemMap({
                                    ...selectedDeptSemMap,
                                    [deptCode]: assignedSems.filter((s) => s !== sem),
                                  });
                                  if (sem === PASSED_OUT_SEMESTER) {
                                    const nextYears = { ...selectedArrearYearsMap };
                                    delete nextYears[deptCode];
                                    setSelectedArrearYearsMap(nextYears);
                                  }
                                }}
                                className={
                                  sem === PASSED_OUT_SEMESTER
                                    ? 'text-amber-700 hover:text-amber-950 font-bold ml-0.5'
                                    : 'text-blue-600 hover:text-blue-900 font-bold ml-0.5'
                                }
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Selected Summary Display */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 text-xs text-slate-700 flex flex-col sm:flex-row justify-between gap-3 shadow-2xs">
              <div>
                <span className="font-bold text-slate-500 uppercase block text-[10px]">
                  Selected Departments &amp; Semesters:
                </span>
                <span className="font-extrabold text-slate-900">
                  {selectedGenDepts.length > 0
                    ? selectedGenDepts
                        .map((d) => {
                          const sems = selectedDeptSemMap[d] || [];
                          const yrs = selectedArrearYearsMap[d] || [];
                          const formatted = sems.map((s) =>
                            s === PASSED_OUT_SEMESTER && yrs.length > 0
                              ? `${formatSemesterLabel(s)} (${yrs.join(', ')})`
                              : formatSemesterLabel(s)
                          );
                          return `${d}: [${formatted.join(', ')}]`;
                        })
                        .join(' | ')
                    : 'None selected'}
                </span>
              </div>
              <div>
                <span className="font-bold text-slate-500 uppercase block text-[10px]">
                  Eligible Students Count:
                </span>
                <span className="font-extrabold text-blue-700 font-mono tabular-nums">
                  {eligibleCount} Students
                </span>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-3.5 px-6 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center gap-2 transition"
              >
                <span>GENERATE SEATING ARRANGEMENT</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Generated Rooms Results & Downloads */}
          {generatedRooms && generatedRooms.length > 0 && (
            <div className="space-y-6 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                  Generated Room Allocations ({generatedRooms.length} Rooms Allocated)
                </h4>
                <button
                  type="button"
                  onClick={() => setShowDownloadAllModal(true)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm flex items-center gap-1.5 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download All Rooms...</span>
                </button>
              </div>

              {/* Seating Verification Alerts (Duplicates / Mode Mismatch) */}
              {(() => {
                const { details: dupDetails } = findDuplicateAllocations(generatedRooms);
                const isInternal = isInternalExam(examType);
                const hasPairedSeatsInTheoryMode =
                  !isInternal &&
                  generatedRooms.some((rm) => rm.seats.some((s) => (s.rollNumber || '').includes('/')));

                return (
                  <div className="space-y-2">
                    {dupDetails.length > 0 && (
                      <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 flex items-start gap-2.5">
                        <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <div className="font-extrabold">
                            Duplicate Register Number Detected ({dupDetails.length}) — Please correct before printing:
                          </div>
                          <div className="font-mono text-[11px] space-y-0.5">
                            {dupDetails.slice(0, 6).map((d) => (
                              <div key={d.roll}>
                                <span className="font-bold">{d.roll}</span> → {d.locations.join(', ')}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                    {hasPairedSeatsInTheoryMode && (
                      <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                        <span>
                          These rooms were generated for 2-students-per-bench internal exams. Click{' '}
                          <span className="font-bold">GENERATE SEATING ARRANGEMENT</span> to re-allocate 1 student per bench for Anna University Theory Examinations.
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Overall Seating Front Page (All Rooms with Overall Grand Total & Separate Download Buttons) */}
              {(() => {
                const isInternal = isInternalExam(examType);
                const overallTitle = getFrontPageExamTitle(examType, examDate, examMonthYear);
                const overallSummary = buildFrontPageSummary(generatedRooms, isInternal, students);
                return (
                  <div className="bg-white border-2 border-slate-300 rounded-2xl shadow-lg overflow-hidden">
                    <div className="p-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-extrabold uppercase tracking-wider">
                          Overall Seating Front Page (All Rooms Summary)
                        </h4>
                        <p className="text-[11px] text-slate-300">
                          Consolidated hall-wise register ranges & overall grand total ({overallSummary.grandTotal} Students across {generatedRooms.length} Rooms)
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={downloadOverallFrontPagePdf}
                          className="px-3 py-1.5 bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold rounded-lg flex items-center gap-1.5 transition shadow-sm"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Overall Front PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={downloadOverallFrontPageExcel}
                          className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition shadow-sm"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Overall Front Excel</span>
                        </button>
                      </div>
                    </div>
                    <div className="p-5 font-serif text-black space-y-2 overflow-x-auto">
                      <div className="text-center space-y-0.5">
                        <div className="text-sm font-extrabold uppercase">JAYA SAKTHI ENGINEERING COLLEGE</div>
                        <div className="text-xs font-bold uppercase">STUDENTS SEATING ARRANGEMENT</div>
                        <div className="text-xs font-bold uppercase">{overallTitle}</div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold pt-1">
                        <div className="flex items-center gap-6">
                          <span>EXAM TIME</span>
                          <span>{examSession}: {examTime}</span>
                        </div>
                        <span>DATE &amp; SESSION : {examDate} - {examSession}</span>
                      </div>
                      <table className="w-full text-xs border-collapse border-2 border-black tabular-nums">
                        <thead>
                          <tr className="text-center font-bold bg-white">
                            <th className="border border-black py-2 px-3">HALL NO</th>
                            <th className="border border-black py-2 px-3">DEPT</th>
                            <th className="border border-black py-2 px-3">YEAR/ SEM</th>
                            <th className="border border-black py-2 px-3">REGISTER NUMBERS</th>
                            <th className="border border-black py-2 px-3">STRENGTH</th>
                          </tr>
                        </thead>
                        <tbody>
                          {overallSummary.rooms.map((rm) =>
                            rm.entries.map((entry, idx) => (
                              <tr key={`overall-${rm.roomNo}-${entry.dept}-${entry.yearSem}-${idx}`} className="text-center">
                                {idx === 0 && (
                                  <td
                                    rowSpan={rm.entries.length}
                                    className="border border-black py-1.5 px-3 font-bold align-middle"
                                  >
                                    {rm.roomNo}
                                  </td>
                                )}
                                <td className="border border-black py-1.5 px-3 font-bold">{entry.dept}</td>
                                <td className="border border-black py-1.5 px-3 font-bold">{entry.yearSem}</td>
                                <td className="border border-black py-1.5 px-3 font-mono">{entry.regRange}</td>
                                <td className="border border-black py-1.5 px-3 font-bold">{entry.strength}</td>
                              </tr>
                            ))
                          )}
                          <tr className="font-bold">
                            <td colSpan={4} className="border border-black py-2 px-4 text-right">
                              GRAND TOTAL
                            </td>
                            <td className="border border-black py-2 px-3 text-center">
                              {overallSummary.grandTotal}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 gap-6">
                {generatedRooms.map((room) => {
                  const isInternal = isInternalExam(examType);
                  const headerConfig = getExamHeaderConfig(examType, examMonthYear);
                  const totalStudentsInRoom = getRoomStudentCount(room, isInternal);
                  const internalRows = isInternal ? buildInternalExamRows(room) : [];
                  const serpentineRows = !isInternal ? buildSerpentineRows(room) : [];
                  const roomFrontTitle = getFrontPageExamTitle(examType, examDate, examMonthYear);
                  const roomFrontSummary = buildFrontPageSummary([room], isInternal, students);
                  const roomFrontEntry = roomFrontSummary.rooms[0];
                  const liveBranchSummary = recomputeRoomFromSeats(room, students).branchSummary;

                  return (
                    <div key={room.roomNo} className={`bg-white border-2 rounded-2xl shadow-xl overflow-hidden ${isInternal ? 'border-blue-300' : 'border-rose-300'}`}>
                      {/* Top Banner Header */}
                      <div className={`p-4 text-white flex flex-wrap items-center justify-between gap-2 ${isInternal ? 'bg-blue-950' : 'bg-rose-950'}`}>
                        <div className="flex items-center gap-3">
                          <CollegeLogo size={36} />
                          <div>
                            <h4 className="text-xs font-extrabold uppercase tracking-wider">
                              {isInternal ? 'COLLEGE INTERNAL EXAMINATION' : 'ANNA UNIVERSITY SEMESTER EXAMINATIONS'}
                            </h4>
                            <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded mt-0.5 ${isInternal ? 'bg-blue-800 text-blue-200' : 'bg-rose-800 text-rose-200'}`}>
                              HALL {room.roomNo} — FRONT PAGE & SEATING ARRANGEMENT
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => downloadPdf(room)}
                            className="px-3 py-1.5 bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold rounded-lg flex items-center gap-1.5 transition shadow-sm"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadExcel(room)}
                            className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition shadow-sm"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Excel</span>
                          </button>
                        </div>
                      </div>

                      <div className="p-6 space-y-5">
                        {/* Per-Room Front Page Preview */}
                        {roomFrontEntry && (
                          <div className="bg-slate-50/70 border border-slate-300 rounded-xl p-4 font-serif text-black space-y-2 overflow-x-auto">
                            <div className="text-center space-y-0.5">
                              <div className="text-sm font-extrabold uppercase">JAYA SAKTHI ENGINEERING COLLEGE</div>
                              <div className="text-xs font-bold uppercase">STUDENTS SEATING ARRANGEMENT</div>
                              <div className="text-xs font-bold uppercase">{roomFrontTitle}</div>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold pt-1">
                              <div className="flex items-center gap-6">
                                <span>EXAM TIME</span>
                                <span>{examSession}: {examTime}</span>
                              </div>
                              <span>DATE &amp; SESSION : {examDate} - {examSession}</span>
                            </div>
                            <table className="w-full text-xs border-collapse border-2 border-black bg-white tabular-nums">
                              <thead>
                                <tr className="text-center font-bold bg-white">
                                  <th className="border border-black py-1.5 px-3">HALL NO</th>
                                  <th className="border border-black py-1.5 px-3">DEPT</th>
                                  <th className="border border-black py-1.5 px-3">YEAR/ SEM</th>
                                  <th className="border border-black py-1.5 px-3">REGISTER NUMBERS</th>
                                  <th className="border border-black py-1.5 px-3">STRENGTH</th>
                                </tr>
                              </thead>
                              <tbody>
                                {roomFrontEntry.entries.map((entry, idx) => (
                                  <tr key={`${room.roomNo}-${entry.dept}-${entry.yearSem}-${idx}`} className="text-center">
                                    {idx === 0 && (
                                      <td
                                        rowSpan={roomFrontEntry.entries.length}
                                        className="border border-black py-1.5 px-3 font-bold align-middle"
                                      >
                                        {roomFrontEntry.roomNo}
                                      </td>
                                    )}
                                    <td className="border border-black py-1.5 px-3 font-bold">{entry.dept}</td>
                                    <td className="border border-black py-1.5 px-3 font-bold">{entry.yearSem}</td>
                                    <td className="border border-black py-1.5 px-3 font-mono">{entry.regRange}</td>
                                    <td className="border border-black py-1.5 px-3 font-bold">{entry.strength}</td>
                                  </tr>
                                ))}
                                <tr className="font-bold">
                                  <td colSpan={4} className="border border-black py-1.5 px-4 text-right">
                                    GRAND TOTAL
                                  </td>
                                  <td className="border border-black py-1.5 px-3 text-center">
                                    {roomFrontSummary.grandTotal}
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* Info bar */}
                        <div className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${isInternal ? 'bg-blue-50/50 border-blue-200' : 'bg-rose-50/50 border-rose-200'}`}>
                          <div className="flex items-center gap-4 flex-wrap font-bold">
                            <div>Date & Session : {examDate} - {examSession}</div>
                            <div>Time : {examTime}</div>
                            <div>Room No. : {room.roomNo}</div>
                          </div>
                          <div className="font-semibold text-slate-700">
                            <span className="font-bold">Total Students : </span>
                            <span className="font-mono text-blue-800 font-extrabold">{totalStudentsInRoom}</span>
                          </div>
                        </div>

                        {/* Branch summary & Department Highlight Key */}
                        {(() => {
                          const roomDeptStyles = buildRoomDeptStyles(room, students);
                          return (
                            <div className="space-y-2">
                              <div className="text-xs text-slate-800">
                                <span className="font-bold">Branch : </span>
                                <span className="font-medium">{liveBranchSummary}</span>
                              </div>
                              {roomDeptStyles.entries.length >= 2 && (
                                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                  <span className="font-bold uppercase tracking-wider text-slate-500">Dept Highlight Key:</span>
                                  {roomDeptStyles.entries.map((item) => (
                                    <span
                                      key={item.dept}
                                      className={`px-2 py-0.5 rounded border border-slate-300 font-mono ${item.style.uiTdClass} ${item.style.uiTextClass}`}
                                    >
                                      {item.dept} ({item.count})
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Invigilator input */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 p-3.5 rounded-xl">
                          <div className="flex items-center gap-2">
                            <User className="w-4 h-4 text-slate-600" />
                            <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">Invigilator Staff Name:</span>
                          </div>
                          <input
                            type="text"
                            value={room.invigilatorName || ''}
                            onChange={(e) => updateRoomInvigilator(room.roomNo, e.target.value)}
                            placeholder="Enter Invigilator / Staff Name for Room..."
                            className="w-full sm:w-80 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-slate-900 shadow-xs"
                          />
                        </div>

                        {/* Seating Pattern sub-header */}
                        <div className="flex items-center justify-between text-xs font-bold text-slate-700 border-b border-slate-200 pb-2">
                          <span>Seating Pattern : {isInternal ? '2 Students per Bench' : '1 Student per Bench'}</span>
                          <span>Standard Benches : {STANDARD_BENCH_COUNT} • Room Capacity : {room.capacity} Students</span>
                        </div>

                        {/* Sheet Title */}
                        <div className="font-serif text-black space-y-1 text-center pt-1">
                          <div className="text-sm font-extrabold tracking-wide uppercase">
                            {headerConfig.title1}
                          </div>
                          <div className="text-xs font-bold uppercase">
                            {headerConfig.centreLabel}
                          </div>
                          <div className="text-xs font-bold uppercase underline underline-offset-2">
                            SEATING ARRANGEMENT
                          </div>
                        </div>

                        {/* Tables */}
                        {(() => {
                          const { duplicateSet } = findDuplicateAllocations(generatedRooms);
                          const roomDeptStyles = buildRoomDeptStyles(room, students);
                          const seatTdClass = (val: string) => {
                            const norm = val ? val.trim().toUpperCase() : '';
                            if (norm && duplicateSet.has(norm)) {
                              return 'border border-black py-1 px-1.5 text-center font-mono bg-rose-100';
                            }
                            const st = roomDeptStyles.getStyleForRoll(norm);
                            return `border border-black py-1 px-1.5 text-center font-mono ${st ? st.uiTdClass : 'bg-white'}`;
                          };
                          const seatInputClass = (val: string) => {
                            const norm = val ? val.trim().toUpperCase() : '';
                            if (norm && duplicateSet.has(norm)) {
                              return `w-full text-center ${isInternal ? 'text-xs' : 'text-sm'} font-bold font-mono focus:bg-amber-50 focus:outline-none rounded px-1 bg-rose-100 text-rose-800 ring-1 ring-rose-400`;
                            }
                            const st = roomDeptStyles.getStyleForRoll(norm);
                            return `w-full text-center ${isInternal ? 'text-xs' : 'text-sm'} font-mono focus:bg-amber-50 focus:outline-none rounded px-1 bg-transparent ${
                              st ? st.uiTextClass : 'font-bold text-slate-900'
                            }`;
                          };

                          return isInternal ? (
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs border-collapse border border-black tabular-nums">
                              <thead>
                                <tr className="text-center font-bold bg-blue-100">
                                  <th className="border border-black py-1.5 px-1 w-10">Bench</th>
                                  <th className="border border-black py-1.5 px-2">Register No. (Seat A)</th>
                                  <th className="border border-black py-1.5 px-2">Register No. (Seat B)</th>
                                  <th className="border border-black py-1.5 px-1 w-10">Bench</th>
                                  <th className="border border-black py-1.5 px-2">Register No. (Seat A)</th>
                                  <th className="border border-black py-1.5 px-2">Register No. (Seat B)</th>
                                  <th className="border border-black py-1.5 px-1 w-10">Bench</th>
                                  <th className="border border-black py-1.5 px-2">Register No. (Seat A)</th>
                                  <th className="border border-black py-1.5 px-2">Register No. (Seat B)</th>
                                  <th className="border border-black py-1.5 px-1 w-10">Bench</th>
                                  <th className="border border-black py-1.5 px-2">Register No. (Seat A)</th>
                                  <th className="border border-black py-1.5 px-2">Register No. (Seat B)</th>
                                </tr>
                              </thead>
                              <tbody>
                                {internalRows.map((r, idx) => (
                                  <tr key={idx}>
                                    {/* Block 1 */}
                                    <td className="border border-black py-1 px-1 text-center font-bold bg-slate-50">{r.b1}</td>
                                    <td className={seatTdClass(r.r1a)}>
                                      {r.b1 !== '' ? (
                                        <input
                                          type="text"
                                          value={r.r1a}
                                          onChange={(e) => updateInternalBenchSeat(room.roomNo, Number(r.b1), 'A', e.target.value)}
                                          className={seatInputClass(r.r1a)}
                                          placeholder="-"
                                        />
                                      ) : ''}
                                    </td>
                                    <td className={seatTdClass(r.r1b)}>
                                      {r.b1 !== '' ? (
                                        <input
                                          type="text"
                                          value={r.r1b}
                                          onChange={(e) => updateInternalBenchSeat(room.roomNo, Number(r.b1), 'B', e.target.value)}
                                          className={seatInputClass(r.r1b)}
                                          placeholder="-"
                                        />
                                      ) : ''}
                                    </td>

                                    {/* Block 2 */}
                                    <td className="border border-black py-1 px-1 text-center font-bold bg-slate-50">{r.b2}</td>
                                    <td className={seatTdClass(r.r2a)}>
                                      {r.b2 !== '' ? (
                                        <input
                                          type="text"
                                          value={r.r2a}
                                          onChange={(e) => updateInternalBenchSeat(room.roomNo, Number(r.b2), 'A', e.target.value)}
                                          className={seatInputClass(r.r2a)}
                                          placeholder="-"
                                        />
                                      ) : ''}
                                    </td>
                                    <td className={seatTdClass(r.r2b)}>
                                      {r.b2 !== '' ? (
                                        <input
                                          type="text"
                                          value={r.r2b}
                                          onChange={(e) => updateInternalBenchSeat(room.roomNo, Number(r.b2), 'B', e.target.value)}
                                          className={seatInputClass(r.r2b)}
                                          placeholder="-"
                                        />
                                      ) : ''}
                                    </td>

                                    {/* Block 3 */}
                                    <td className="border border-black py-1 px-1 text-center font-bold bg-slate-50">{r.b3}</td>
                                    <td className={seatTdClass(r.r3a)}>
                                      {r.b3 !== '' ? (
                                        <input
                                          type="text"
                                          value={r.r3a}
                                          onChange={(e) => updateInternalBenchSeat(room.roomNo, Number(r.b3), 'A', e.target.value)}
                                          className={seatInputClass(r.r3a)}
                                          placeholder="-"
                                        />
                                      ) : ''}
                                    </td>
                                    <td className={seatTdClass(r.r3b)}>
                                      {r.b3 !== '' ? (
                                        <input
                                          type="text"
                                          value={r.r3b}
                                          onChange={(e) => updateInternalBenchSeat(room.roomNo, Number(r.b3), 'B', e.target.value)}
                                          className={seatInputClass(r.r3b)}
                                          placeholder="-"
                                        />
                                      ) : ''}
                                    </td>

                                    {/* Block 4 */}
                                    <td className="border border-black py-1 px-1 text-center font-bold bg-slate-50">{r.b4}</td>
                                    <td className={seatTdClass(r.r4a)}>
                                      {r.b4 !== '' ? (
                                        <input
                                          type="text"
                                          value={r.r4a}
                                          onChange={(e) => updateInternalBenchSeat(room.roomNo, Number(r.b4), 'A', e.target.value)}
                                          className={seatInputClass(r.r4a)}
                                          placeholder="-"
                                        />
                                      ) : ''}
                                    </td>
                                    <td className={seatTdClass(r.r4b)}>
                                      {r.b4 !== '' ? (
                                        <input
                                          type="text"
                                          value={r.r4b}
                                          onChange={(e) => updateInternalBenchSeat(room.roomNo, Number(r.b4), 'B', e.target.value)}
                                          className={seatInputClass(r.r4b)}
                                          placeholder="-"
                                        />
                                      ) : ''}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs border-collapse border border-black tabular-nums">
                              <thead>
                                <tr className="text-center font-bold bg-rose-100">
                                  <th className="border border-black py-1.5 px-2 w-12">Seat No</th>
                                  <th className="border border-black py-1.5 px-2">Register No</th>
                                  <th className="border border-black py-1.5 px-2 w-12">Seat No</th>
                                  <th className="border border-black py-1.5 px-2">Register No</th>
                                  <th className="border border-black py-1.5 px-2 w-12">Seat No</th>
                                  <th className="border border-black py-1.5 px-2">Register No</th>
                                  <th className="border border-black py-1.5 px-2 w-12">Seat No</th>
                                  <th className="border border-black py-1.5 px-2">Register No</th>
                                </tr>
                              </thead>
                              <tbody>
                                {serpentineRows.map((row, idx) => (
                                  <tr key={idx}>
                                    <td className="border border-black py-1 px-1.5 text-center font-bold bg-slate-50">{row.s1}</td>
                                    <td className={seatTdClass(row.r1)}>
                                      {row.s1 !== '' ? (
                                        <input
                                          type="text"
                                          value={row.r1}
                                          onChange={(e) => updateSeatRollNumber(room.roomNo, row.s1, e.target.value)}
                                          className={seatInputClass(row.r1)}
                                          placeholder="-"
                                        />
                                      ) : ''}
                                    </td>
                                    <td className="border border-black py-1 px-1.5 text-center font-bold bg-slate-50">{row.s2}</td>
                                    <td className={seatTdClass(row.r2)}>
                                      {row.s2 !== '' ? (
                                        <input
                                          type="text"
                                          value={row.r2}
                                          onChange={(e) => updateSeatRollNumber(room.roomNo, row.s2, e.target.value)}
                                          className={seatInputClass(row.r2)}
                                          placeholder="-"
                                        />
                                      ) : ''}
                                    </td>
                                    <td className="border border-black py-1 px-1.5 text-center font-bold bg-slate-50">{row.s3}</td>
                                    <td className={seatTdClass(row.r3)}>
                                      {row.s3 !== '' ? (
                                        <input
                                          type="text"
                                          value={row.r3}
                                          onChange={(e) => updateSeatRollNumber(room.roomNo, row.s3, e.target.value)}
                                          className={seatInputClass(row.r3)}
                                          placeholder="-"
                                        />
                                      ) : ''}
                                    </td>
                                    <td className="border border-black py-1 px-1.5 text-center font-bold bg-slate-50">{row.s4}</td>
                                    <td className={seatTdClass(row.r4)}>
                                      {row.s4 !== '' ? (
                                        <input
                                          type="text"
                                          value={row.r4}
                                          onChange={(e) => updateSeatRollNumber(room.roomNo, row.s4, e.target.value)}
                                          className={seatInputClass(row.r4)}
                                          placeholder="-"
                                        />
                                      ) : ''}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        );
                        })()}

                        {/* Note at bottom */}
                        <div className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${isInternal ? 'bg-blue-50/70 border-blue-200 text-blue-900' : 'bg-rose-50/70 border-rose-200 text-rose-900'}`}>
                          <div className="font-bold flex items-center gap-1">
                            <span className="w-4 h-4 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px]">i</span>
                            <span>Note :</span>
                          </div>
                          <div className="space-y-0.5">
                            {isInternal ? (
                              <>
                                <div>• Up to two students occupy each bench (Seat A and Seat B) as per the above arrangement.</div>
                                <div>• Students must sit only in their allotted bench and seat position.</div>
                              </>
                            ) : (
                              <>
                                <div>• Only one student should occupy each bench.</div>
                                <div>• Students must sit only in their allotted seat as per the above arrangement.</div>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex justify-end pt-4 pr-2">
                          <div className="text-center font-bold text-xs">
                            <div className="h-8"></div>
                            <div>CHIEF SUPERINTENDENT</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-6 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Manage Departments & Semester Students</h3>
              <p className="text-xs text-slate-500">
                Add, edit, or delete departments and manage Semester 1 to 8 student roll numbers with live database sync.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingDept(null);
                setDeptCodeInput('');
                setDeptNameInput('');
                setShowAddDeptModal(true);
              }}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-sm flex items-center gap-1.5 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add Department</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {departments.map((dept) => {
              const deptStudentCount = students.filter(
                (s) => s.deptCode.trim().toUpperCase() === dept.code.trim().toUpperCase()
              ).length;
              return (
                <div
                  key={dept.id}
                  className={`group flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition ${
                    selectedDeptCode === dept.code
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedDeptCode(dept.code)}
                    className="flex items-center gap-1.5"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>
                      {dept.code} - {dept.name}
                    </span>
                    <span
                      className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                        selectedDeptCode === dept.code ? 'bg-white/15 text-slate-200' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {deptStudentCount}
                    </span>
                  </button>
                  <div className="flex items-center gap-1 pl-2 border-l border-slate-300/40">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingDept(dept);
                        setDeptCodeInput(dept.code);
                        setDeptNameInput(dept.name);
                        setShowAddDeptModal(true);
                      }}
                      className="p-1 hover:text-blue-400 transition"
                      title="Edit Department"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => requestDeleteDepartment(e, dept)}
                      className="p-1 hover:text-rose-400 transition"
                      title="Delete Department"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {departments.length > 0 && (
            <>
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Select Semester for {selectedDeptCode}
                  </h4>
                  <span className="text-xs font-semibold text-slate-600 bg-white px-3 py-1 rounded-lg border border-slate-200 shadow-2xs font-mono tabular-nums">
                    Total Students in {formatSemesterLabel(selectedSemester)}: {currentSemesterStudentsAll.length}
                  </span>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-10 gap-2">
                  {ALL_SEMESTERS.map((sem) => {
                    const isPassedOut = sem === PASSED_OUT_SEMESTER;
                    const isSelected = selectedSemester === sem;
                    const count = students.filter(
                      (s) =>
                        s.deptCode.trim().toUpperCase() === selectedDeptCode.trim().toUpperCase() &&
                        Number(s.semester) === sem
                    ).length;
                    return (
                      <button
                        key={sem}
                        type="button"
                        onClick={() => setSelectedSemester(sem)}
                        className={`py-2 px-3 rounded-xl text-xs font-bold transition flex flex-col items-center justify-center gap-0.5 ${
                          isPassedOut ? 'col-span-4 sm:col-span-2' : ''
                        } ${
                          isSelected
                            ? isPassedOut
                              ? 'bg-amber-600 text-white shadow-md'
                              : 'bg-blue-600 text-white shadow-md'
                            : isPassedOut
                              ? 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
                              : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        <span className="leading-tight text-center">{formatSemesterLabel(sem)}</span>
                        <span className="text-[10px] opacity-80 font-mono tabular-nums">({count})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-100 pb-3">
                    <h4 className="text-xs font-bold text-slate-900 uppercase">
                      Add Student Roll Numbers ({selectedDeptCode} - {formatSemesterLabel(selectedSemester)})
                    </h4>
                    <div className="flex bg-slate-100 p-1 rounded-lg text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setAddMode('single')}
                        className={`px-3 py-1 rounded-md transition ${
                          addMode === 'single' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        Single Entry
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddMode('bulk')}
                        className={`px-3 py-1 rounded-md transition ${
                          addMode === 'bulk' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        Bulk Entry
                      </button>
                    </div>
                  </div>

                  {selectedSemester === PASSED_OUT_SEMESTER && (
                    <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3 space-y-2">
                      <label className="block text-[11px] font-bold text-amber-950">
                        Passed Out / Batch Year <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 2025 or 2020-2024"
                        value={passedOutYearInput}
                        onChange={(e) => setPassedOutYearInput(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-amber-300 rounded-xl font-mono font-semibold focus:outline-none focus:ring-1 focus:ring-amber-600"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {PASSED_OUT_YEAR_PRESETS.map((yr) => (
                          <button
                            key={yr}
                            type="button"
                            onClick={() => setPassedOutYearInput(yr)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono border transition ${
                              passedOutYearInput.trim() === yr
                                ? 'bg-amber-600 text-white border-amber-600'
                                : 'bg-white text-amber-900 border-amber-200 hover:bg-amber-100'
                            }`}
                          >
                            {yr}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {addMode === 'single' ? (
                    <form onSubmit={handleAddStudents} className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Student Roll Number / Reg No
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. 112024104001"
                          value={singleRollInput}
                          onChange={(e) => setSingleRollInput(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-1 focus:ring-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Student Name (Optional)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Arun Kumar S"
                          value={singleNameInput}
                          onChange={(e) => setSingleNameInput(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-slate-900"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Student Roll Number</span>
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleAddStudents} className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {selectedSemester === PASSED_OUT_SEMESTER
                            ? 'Bulk Paste (Roll | Roll, Name | Roll, Name, Year — uses selected year if omitted)'
                            : 'Bulk Paste (One per line or Roll,Name)'}
                        </label>
                        <textarea
                          rows={5}
                          required
                          placeholder={
                            selectedSemester === PASSED_OUT_SEMESTER
                              ? '112020104001, Arun Kumar, 2024\n112020104002, Priya V\n112021104003, 2025'
                              : '112024104001, Arun Kumar\n112024104002, Priya V\n112024104003'
                          }
                          value={bulkRollsInput}
                          onChange={(e) => setBulkRollsInput(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-1 focus:ring-slate-900"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Import Bulk Students</span>
                      </button>
                    </form>
                  )}
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-100 pb-3 mb-3">
                      <h4 className="text-xs font-bold text-slate-900 uppercase">
                        Enrolled Students ({currentSemesterStudents.length}
                        {selectedSemester === PASSED_OUT_SEMESTER && passedOutYearFilter !== 'ALL'
                          ? ` / ${currentSemesterStudentsAll.length}`
                          : ''}
                        )
                      </h4>
                      {currentSemesterStudentsAll.length > 0 && (
                        <button
                          type="button"
                          onClick={requestDeleteAllSemesterStudents}
                          className="text-[11px] font-bold text-rose-700 hover:text-rose-900 transition flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete All in {formatSemesterLabel(selectedSemester)}</span>
                        </button>
                      )}
                    </div>

                    {selectedSemester === PASSED_OUT_SEMESTER && passedOutYearsInCurrentDept.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 mb-3">
                        <span className="text-[10px] font-bold uppercase text-slate-500 mr-1">Filter Year:</span>
                        <button
                          type="button"
                          onClick={() => setPassedOutYearFilter('ALL')}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${
                            passedOutYearFilter === 'ALL'
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          All ({currentSemesterStudentsAll.length})
                        </button>
                        {passedOutYearsInCurrentDept.map((yr) => {
                          const yrCount = currentSemesterStudentsAll.filter(
                            (s) => ((s.passedOutYear || '').trim() || 'Unspecified') === yr
                          ).length;
                          return (
                            <button
                              key={yr}
                              type="button"
                              onClick={() => setPassedOutYearFilter(yr)}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono border transition ${
                                passedOutYearFilter === yr
                                  ? 'bg-amber-600 text-white border-amber-600'
                                  : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                              }`}
                            >
                              {yr} ({yrCount})
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                      {currentSemesterStudents.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-8">
                          No student roll numbers added for {selectedDeptCode} - {formatSemesterLong(selectedSemester)}
                          {selectedSemester === PASSED_OUT_SEMESTER && passedOutYearFilter !== 'ALL'
                            ? ` (${passedOutYearFilter})`
                            : ''}{' '}
                          yet.
                        </p>
                      ) : (
                        currentSemesterStudents.map((st, idx) => (
                          <div
                            key={st.id}
                            className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-slate-400 text-[10px] w-6 tabular-nums">
                                {idx + 1}.
                              </span>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono font-bold text-slate-900">{st.rollNumber}</span>
                                  {Number(st.semester) === PASSED_OUT_SEMESTER && (
                                    <span className="text-[10px] font-mono font-bold bg-amber-100 text-amber-900 border border-amber-200 px-1.5 py-0.5 rounded">
                                      Year: {st.passedOutYear?.trim() || 'Unspecified'}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500">{st.studentName}</div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStudent(st);
                                  setEditRollInput(st.rollNumber);
                                  setEditNameInput(st.studentName || '');
                                  setEditPassedOutYearInput(st.passedOutYear || '');
                                }}
                                className="p-1.5 text-slate-600 hover:text-blue-600 rounded-lg hover:bg-white transition"
                                title="Edit Student"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteStudent(st.id)}
                                className="p-1.5 text-slate-600 hover:text-rose-600 rounded-lg hover:bg-white transition"
                                title="Delete Student"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Add / Edit Department Modal */}
      {showAddDeptModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 mb-4">
              {editingDept ? 'Edit Department' : 'Add New Department'}
            </h3>
            <form onSubmit={handleSaveDepartment} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Department Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MECH"
                  value={deptCodeInput}
                  onChange={(e) => setDeptCodeInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Department Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mechanical Engineering"
                  value={deptNameInput}
                  onChange={(e) => setDeptNameInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddDeptModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-sm transition"
                >
                  {editingDept ? 'Update Department' : 'Save Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Student Modal */}
      {editingStudent && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 mb-4">Edit Student Roll Number</h3>
            <form onSubmit={handleUpdateStudent} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Roll Number / Reg No</label>
                <input
                  type="text"
                  required
                  value={editRollInput}
                  onChange={(e) => setEditRollInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Student Name</label>
                <input
                  type="text"
                  value={editNameInput}
                  onChange={(e) => setEditNameInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>
              {Number(editingStudent.semester) === PASSED_OUT_SEMESTER && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Passed Out / Batch Year
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 2024 or 2020-2024"
                    value={editPassedOutYearInput}
                    onChange={(e) => setEditPassedOutYearInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {PASSED_OUT_YEAR_PRESETS.map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setEditPassedOutYearInput(yr)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono border transition ${
                          editPassedOutYearInput.trim() === yr
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        {yr}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-sm transition"
                >
                  Update Student Data
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* In-App Confirmation Modal (works inside sandboxed iframes without window.confirm) */}
      {confirmDialog && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-50 text-rose-600 flex-shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{confirmDialog.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{confirmDialog.message}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  await action();
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Download All Rooms Format Selection Modal */}
      {showDownloadAllModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Download All Room Seating Arrangements</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Choose the export format for all {generatedRooms?.length || 0} allocated rooms combined into a single file:
            </p>
            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={downloadAllRoomsPdf}
                className="w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-sm flex items-center justify-center gap-2 transition"
              >
                <FileText className="w-4 h-4" />
                <span>1. Download as PDF (All Front Pages + All Rooms)</span>
              </button>
              <button
                type="button"
                onClick={downloadAllRoomsExcel}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm flex items-center justify-center gap-2 transition"
              >
                <Download className="w-4 h-4" />
                <span>2. Download as Excel (All Front Pages + All Rooms)</span>
              </button>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowDownloadAllModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

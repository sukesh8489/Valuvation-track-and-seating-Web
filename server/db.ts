/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_CATALOG } from '../src/data/initialCatalog.ts';
import { INITIAL_VALUATION_DAYS } from '../src/data/initialData.ts';
import type { CatalogState, DailyValuationDay } from '../src/types/valuation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
export const DB_FILE_PATH = path.resolve(DATA_DIR, 'valuatrack.db');
const LEGACY_JSON_PATH = path.resolve(ROOT_DIR, 'camp-live-data.json');

export interface SeatingDepartmentRecord {
  id: string;
  code: string;
  name: string;
}

export interface SeatingStudentRecord {
  id: string;
  deptCode: string;
  semester: number;
  rollNumber: string;
  studentName?: string;
  passedOutYear?: string;
}

export interface SeatingAllocationState {
  examMonthYear: string;
  examDate: string;
  examSession: 'FN' | 'AN';
  examType?: string;
  examTime?: string;
  roomListInput: string;
  rooms: {
    roomNo: string;
    capacity: number;
    branchSummary: string;
    invigilatorName?: string;
    seats: {
      seatNo: number | string;
      rollNumber: string;
      deptCode?: string;
      semester?: number;
      deptCodeB?: string;
      semesterB?: number;
    }[];
  }[];
  updatedAt: string;
}

export interface SeatingState {
  departments: SeatingDepartmentRecord[];
  students: SeatingStudentRecord[];
  allocations: SeatingAllocationState | null;
}

export const DEFAULT_SEATING_DEPARTMENTS: SeatingDepartmentRecord[] = [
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

export function makeSafeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Ensure persistent data directory exists
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_FILE_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS db_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS valuation_catalog (
    id TEXT PRIMARY KEY,
    data_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS valuation_days (
    date TEXT PRIMARY KEY,
    sort_order INTEGER NOT NULL DEFAULT 0,
    data_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS seating_departments (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS seating_students (
    id TEXT PRIMARY KEY,
    dept_code TEXT NOT NULL,
    semester INTEGER NOT NULL,
    roll_number TEXT NOT NULL,
    student_name TEXT,
    passed_out_year TEXT,
    updated_at TEXT NOT NULL,
    UNIQUE(dept_code, semester, roll_number)
  );

  CREATE INDEX IF NOT EXISTS idx_seating_students_dept_sem
    ON seating_students (dept_code, semester);

  CREATE TABLE IF NOT EXISTS seating_allocations (
    id TEXT PRIMARY KEY,
    exam_month_year TEXT NOT NULL,
    exam_date TEXT NOT NULL,
    exam_session TEXT NOT NULL,
    exam_type TEXT NOT NULL,
    exam_time TEXT NOT NULL,
    room_list_input TEXT NOT NULL,
    rooms_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS seating_auth (
    id TEXT PRIMARY KEY,
    login_id TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

// Safe schema migration for existing SQLite databases created before passed_out_year existed
try {
  const cols = db.prepare('PRAGMA table_info(seating_students)').all() as { name: string }[];
  if (!cols.some((c) => c.name === 'passed_out_year')) {
    db.exec('ALTER TABLE seating_students ADD COLUMN passed_out_year TEXT');
  }
} catch (err) {
  console.warn('SQLite migration check warning:', err);
}

function runInTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    throw err;
  }
}

function getMeta(key: string): string | null {
  const row = db.prepare('SELECT value FROM db_meta WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : null;
}

function setMeta(key: string, value: string): void {
  db.prepare(
    'INSERT INTO db_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, value);
}

// One-time initialization & migration from legacy JSON file if present
function initializeDatabase(): void {
  if (getMeta('initialized_v1') === 'true') {
    return;
  }

  let legacyCatalog: CatalogState | null = null;
  let legacyDays: DailyValuationDay[] | null = null;
  let legacySeating: Partial<SeatingState> | null = null;

  if (fs.existsSync(LEGACY_JSON_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(LEGACY_JSON_PATH, 'utf-8'));
      if (parsed?.catalogState) legacyCatalog = parsed.catalogState;
      if (Array.isArray(parsed?.valuationDays)) legacyDays = parsed.valuationDays;
      if (parsed?.seatingState) legacySeating = parsed.seatingState;
    } catch (err) {
      console.warn('Could not migrate legacy camp-live-data.json, using defaults:', err);
    }
  }

  const now = new Date().toISOString();

  runInTransaction(() => {
    // 1. Seed catalog
    const catalogRow = db.prepare('SELECT id FROM valuation_catalog WHERE id = ?').get('main');
    if (!catalogRow) {
      db.prepare(
        'INSERT INTO valuation_catalog (id, data_json, updated_at) VALUES (?, ?, ?)'
      ).run('main', JSON.stringify(legacyCatalog || INITIAL_CATALOG), now);
    }

    // 2. Seed valuation days
    const dayCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM valuation_days').get() as {
      cnt: number;
    };
    if ((dayCountRow?.cnt || 0) === 0) {
      const daysToSeed = legacyDays && legacyDays.length > 0 ? legacyDays : INITIAL_VALUATION_DAYS;
      const insertDay = db.prepare(
        'INSERT OR REPLACE INTO valuation_days (date, sort_order, data_json, updated_at) VALUES (?, ?, ?, ?)'
      );
      daysToSeed.forEach((day, idx) => {
        if (day?.date) {
          insertDay.run(String(day.date), idx, JSON.stringify(day), now);
        }
      });
    }

    // 3. Seed seating departments
    const deptCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM seating_departments').get() as {
      cnt: number;
    };
    if ((deptCountRow?.cnt || 0) === 0) {
      const deptsToSeed =
        Array.isArray(legacySeating?.departments) && legacySeating.departments.length > 0
          ? legacySeating.departments
          : DEFAULT_SEATING_DEPARTMENTS;
      const insertDept = db.prepare(
        'INSERT OR IGNORE INTO seating_departments (id, code, name, sort_order, updated_at) VALUES (?, ?, ?, ?, ?)'
      );
      deptsToSeed.forEach((dept, idx) => {
        const code = String(dept?.code || '').trim().toUpperCase().slice(0, 24);
        const name = String(dept?.name || '').trim().slice(0, 120);
        const id = String(dept?.id || makeSafeId('dept')).slice(0, 128);
        if (code && name) {
          insertDept.run(id, code, name, idx, now);
        }
      });
    }

    // 4. Migrate legacy seating students if present
    if (Array.isArray(legacySeating?.students) && legacySeating.students.length > 0) {
      const insertStudent = db.prepare(
        `INSERT OR IGNORE INTO seating_students (id, dept_code, semester, roll_number, student_name, passed_out_year, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const s of legacySeating.students) {
        const deptCode = String(s?.deptCode || '').trim().toUpperCase().slice(0, 24);
        const semester = Number(s?.semester);
        const rollNumber = String(s?.rollNumber || '').trim().toUpperCase().slice(0, 50);
        const studentName = s?.studentName ? String(s.studentName).trim().slice(0, 120) : null;
        const passedOutYear = s?.passedOutYear ? String(s.passedOutYear).trim().slice(0, 20) : null;
        const id = String(s?.id || makeSafeId('stud')).slice(0, 128);
        if (deptCode && rollNumber && Number.isInteger(semester) && semester >= 1 && semester <= 9) {
          insertStudent.run(id, deptCode, semester, rollNumber, studentName, passedOutYear, now);
        }
      }
    }

    // 5. Migrate legacy seating allocation if present
    if (
      legacySeating?.allocations &&
      Array.isArray(legacySeating.allocations.rooms) &&
      legacySeating.allocations.rooms.length > 0
    ) {
      const alloc = legacySeating.allocations;
      db.prepare(
        `INSERT OR REPLACE INTO seating_allocations
         (id, exam_month_year, exam_date, exam_session, exam_type, exam_time, room_list_input, rooms_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        'latest',
        String(alloc.examMonthYear || 'NOV/DEC 2026').slice(0, 60),
        String(alloc.examDate || '').slice(0, 30),
        alloc.examSession === 'FN' ? 'FN' : 'AN',
        String(alloc.examType || 'ANNA UNIVERSITY THEORY EXAMINATIONS').slice(0, 100),
        String(alloc.examTime || '').slice(0, 50),
        String(alloc.roomListInput || '').slice(0, 500),
        JSON.stringify(alloc.rooms.slice(0, 100)),
        alloc.updatedAt || now
      );
    }

    setMeta('initialized_v1', 'true');
  });
}

initializeDatabase();

// --- Catalog DB Operations ---

export function getCatalogFromDb(): CatalogState {
  const row = db
    .prepare('SELECT data_json FROM valuation_catalog WHERE id = ?')
    .get('main') as { data_json: string } | undefined;
  if (!row) {
    saveCatalogToDb(INITIAL_CATALOG);
    return { ...INITIAL_CATALOG };
  }
  try {
    return JSON.parse(row.data_json) as CatalogState;
  } catch {
    return { ...INITIAL_CATALOG };
  }
}

export function saveCatalogToDb(catalog: CatalogState): void {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO valuation_catalog (id, data_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`
  ).run('main', JSON.stringify(catalog), now);
}

// --- Valuation Days DB Operations ---

export function getValuationDaysFromDb(): DailyValuationDay[] {
  const rows = db
    .prepare('SELECT data_json FROM valuation_days ORDER BY sort_order ASC, date ASC')
    .all() as { data_json: string }[];
  const days: DailyValuationDay[] = [];
  for (const row of rows) {
    try {
      days.push(JSON.parse(row.data_json) as DailyValuationDay);
    } catch {}
  }
  return days;
}

export function upsertValuationDayInDb(day: DailyValuationDay): DailyValuationDay {
  const now = new Date().toISOString();
  const existing = db
    .prepare('SELECT sort_order FROM valuation_days WHERE date = ?')
    .get(day.date) as { sort_order: number } | undefined;

  let sortOrder = existing?.sort_order;
  if (sortOrder === undefined) {
    const maxRow = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM valuation_days')
      .get() as { max_order: number };
    sortOrder = Number(maxRow?.max_order ?? -1) + 1;
  }

  db.prepare(
    `INSERT INTO valuation_days (date, sort_order, data_json, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`
  ).run(String(day.date), sortOrder, JSON.stringify(day), now);

  return day;
}

export function deleteValuationDayFromDb(date: string): void {
  db.prepare('DELETE FROM valuation_days WHERE date = ?').run(String(date));
}

// --- Seating Arrangement DB Operations ---

export function getSeatingStateFromDb(): SeatingState {
  const deptRows = db
    .prepare('SELECT id, code, name FROM seating_departments ORDER BY sort_order ASC, code ASC')
    .all() as { id: string; code: string; name: string }[];

  const studentRows = db
    .prepare(
      'SELECT id, dept_code, semester, roll_number, student_name, passed_out_year FROM seating_students ORDER BY dept_code ASC, semester ASC, roll_number ASC'
    )
    .all() as {
    id: string;
    dept_code: string;
    semester: number;
    roll_number: string;
    student_name: string | null;
    passed_out_year: string | null;
  }[];

  const allocRow = db
    .prepare(
      `SELECT exam_month_year, exam_date, exam_session, exam_type, exam_time, room_list_input, rooms_json, updated_at
       FROM seating_allocations WHERE id = ?`
    )
    .get('latest') as
    | {
        exam_month_year: string;
        exam_date: string;
        exam_session: string;
        exam_type: string;
        exam_time: string;
        room_list_input: string;
        rooms_json: string;
        updated_at: string;
      }
    | undefined;

  let allocations: SeatingAllocationState | null = null;
  if (allocRow) {
    try {
      const rooms = JSON.parse(allocRow.rooms_json);
      if (Array.isArray(rooms)) {
        allocations = {
          examMonthYear: allocRow.exam_month_year,
          examDate: allocRow.exam_date,
          examSession: allocRow.exam_session === 'FN' ? 'FN' : 'AN',
          examType: allocRow.exam_type,
          examTime: allocRow.exam_time,
          roomListInput: allocRow.room_list_input,
          rooms,
          updatedAt: allocRow.updated_at,
        };
      }
    } catch {}
  }

  return {
    departments: deptRows.map((r) => ({ id: r.id, code: r.code, name: r.name })),
    students: studentRows.map((r) => ({
      id: r.id,
      deptCode: r.dept_code,
      semester: Number(r.semester),
      rollNumber: r.roll_number,
      ...(r.student_name ? { studentName: r.student_name } : {}),
      ...(r.passed_out_year ? { passedOutYear: r.passed_out_year } : {}),
    })),
    allocations,
  };
}

export function createSeatingDepartmentInDb(input: {
  id?: string;
  code: string;
  name: string;
}): { ok: true; department: SeatingDepartmentRecord } | { ok: false; status: number; error: string } {
  const code = String(input.code || '').trim().toUpperCase().slice(0, 24);
  const name = String(input.name || '').trim().slice(0, 120);
  if (!code || !name) {
    return { ok: false, status: 400, error: 'Department code and name are required' };
  }

  const existing = db
    .prepare('SELECT id FROM seating_departments WHERE UPPER(code) = ?')
    .get(code) as { id: string } | undefined;
  if (existing) {
    return { ok: false, status: 409, error: `Department ${code} already exists` };
  }

  let id =
    input.id && /^[a-zA-Z0-9_-]+$/.test(String(input.id))
      ? String(input.id).slice(0, 128)
      : makeSafeId('dept');
  if (db.prepare('SELECT id FROM seating_departments WHERE id = ?').get(id)) {
    id = makeSafeId('dept');
  }
  const maxOrderRow = db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM seating_departments')
    .get() as { max_order: number };
  const sortOrder = Number(maxOrderRow?.max_order ?? -1) + 1;
  const now = new Date().toISOString();

  db.prepare(
    'INSERT INTO seating_departments (id, code, name, sort_order, updated_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, code, name, sortOrder, now);

  return { ok: true, department: { id, code, name } };
}

export function updateSeatingDepartmentInDb(
  id: string,
  input: { code: string; name: string }
): { ok: true; department: SeatingDepartmentRecord } | { ok: false; status: number; error: string } {
  const code = String(input.code || '').trim().toUpperCase().slice(0, 24);
  const name = String(input.name || '').trim().slice(0, 120);
  if (!code || !name) {
    return { ok: false, status: 400, error: 'Department code and name are required' };
  }

  const current = db
    .prepare('SELECT id, code FROM seating_departments WHERE id = ?')
    .get(id) as { id: string; code: string } | undefined;
  if (!current) {
    return { ok: false, status: 404, error: 'Department not found' };
  }

  const conflict = db
    .prepare('SELECT id FROM seating_departments WHERE UPPER(code) = ? AND id != ?')
    .get(code, id) as { id: string } | undefined;
  if (conflict) {
    return { ok: false, status: 409, error: `Department ${code} already exists` };
  }

  const now = new Date().toISOString();
  runInTransaction(() => {
    db.prepare(
      'UPDATE seating_departments SET code = ?, name = ?, updated_at = ? WHERE id = ?'
    ).run(code, name, now, id);

    if (current.code.trim().toUpperCase() !== code) {
      db.prepare(
        'UPDATE seating_students SET dept_code = ?, updated_at = ? WHERE UPPER(dept_code) = ?'
      ).run(code, now, current.code.trim().toUpperCase());
    }
  });

  return { ok: true, department: { id, code, name } };
}

export function deleteSeatingDepartmentInDb(idOrCode: string): { deletedId: string | null } {
  const target = db
    .prepare('SELECT id, code FROM seating_departments WHERE id = ? OR UPPER(code) = ?')
    .get(idOrCode, String(idOrCode).trim().toUpperCase()) as
    | { id: string; code: string }
    | undefined;

  if (!target) {
    return { deletedId: null };
  }

  runInTransaction(() => {
    db.prepare('DELETE FROM seating_departments WHERE id = ?').run(target.id);
    db.prepare('DELETE FROM seating_students WHERE UPPER(dept_code) = ?').run(
      target.code.trim().toUpperCase()
    );
  });

  return { deletedId: target.id };
}

export function addSeatingStudentsInDb(
  incomingList: {
    id?: string;
    deptCode: string;
    semester: number;
    rollNumber: string;
    studentName?: string;
    passedOutYear?: string;
  }[]
): SeatingStudentRecord[] {
  const added: SeatingStudentRecord[] = [];
  const now = new Date().toISOString();

  runInTransaction(() => {
    const checkExists = db.prepare(
      'SELECT id FROM seating_students WHERE UPPER(dept_code) = ? AND semester = ? AND UPPER(roll_number) = ?'
    );
    const checkIdExists = db.prepare('SELECT id FROM seating_students WHERE id = ?');
    const insertStmt = db.prepare(
      `INSERT INTO seating_students (id, dept_code, semester, roll_number, student_name, passed_out_year, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    for (const item of incomingList) {
      const deptCode = String(item?.deptCode || '').trim().toUpperCase().slice(0, 24);
      const semester = Number(item?.semester);
      const rollNumber = String(item?.rollNumber || '').trim().toUpperCase().slice(0, 50);
      const studentName = String(item?.studentName || `Student ${rollNumber}`).trim().slice(0, 120);
      const passedOutYear = item?.passedOutYear ? String(item.passedOutYear).trim().slice(0, 20) : '';

      if (!deptCode || !rollNumber || !Number.isInteger(semester) || semester < 1 || semester > 9) {
        continue;
      }

      if (checkExists.get(deptCode, semester, rollNumber)) {
        continue;
      }

      let id =
        item?.id && /^[a-zA-Z0-9_-]+$/.test(String(item.id))
          ? String(item.id).slice(0, 128)
          : makeSafeId('stud');
      if (checkIdExists.get(id)) {
        id = makeSafeId('stud');
      }

      insertStmt.run(id, deptCode, semester, rollNumber, studentName, passedOutYear || null, now);
      added.push({
        id,
        deptCode,
        semester,
        rollNumber,
        studentName,
        ...(passedOutYear ? { passedOutYear } : {}),
      });
    }
  });

  return added;
}

export function updateSeatingStudentInDb(
  id: string,
  input: { rollNumber?: string; studentName?: string; passedOutYear?: string }
): { ok: true; student: SeatingStudentRecord } | { ok: false; status: number; error: string } {
  const existing = db
    .prepare(
      'SELECT id, dept_code, semester, roll_number, student_name, passed_out_year FROM seating_students WHERE id = ?'
    )
    .get(id) as
    | {
        id: string;
        dept_code: string;
        semester: number;
        roll_number: string;
        student_name: string | null;
        passed_out_year: string | null;
      }
    | undefined;

  if (!existing) {
    return { ok: false, status: 404, error: 'Student not found' };
  }

  const rollNumber = String(input.rollNumber || existing.roll_number)
    .trim()
    .toUpperCase()
    .slice(0, 50);
  if (!rollNumber) {
    return { ok: false, status: 400, error: 'Roll number is required' };
  }

  const duplicate = db
    .prepare(
      'SELECT id FROM seating_students WHERE UPPER(dept_code) = ? AND semester = ? AND UPPER(roll_number) = ? AND id != ?'
    )
    .get(existing.dept_code.trim().toUpperCase(), existing.semester, rollNumber, id) as
    | { id: string }
    | undefined;
  if (duplicate) {
    return {
      ok: false,
      status: 409,
      error: `Roll number ${rollNumber} already exists in ${existing.dept_code} (Semester ${existing.semester})`,
    };
  }

  const studentName = String(input.studentName ?? existing.student_name ?? '')
    .trim()
    .slice(0, 120);
  const passedOutYear =
    input.passedOutYear !== undefined
      ? String(input.passedOutYear || '').trim().slice(0, 20)
      : String(existing.passed_out_year || '').trim().slice(0, 20);
  const now = new Date().toISOString();

  db.prepare(
    'UPDATE seating_students SET roll_number = ?, student_name = ?, passed_out_year = ?, updated_at = ? WHERE id = ?'
  ).run(rollNumber, studentName || null, passedOutYear || null, now, id);

  return {
    ok: true,
    student: {
      id: existing.id,
      deptCode: existing.dept_code,
      semester: Number(existing.semester),
      rollNumber,
      ...(studentName ? { studentName } : {}),
      ...(passedOutYear ? { passedOutYear } : {}),
    },
  };
}

export function deleteSeatingStudentInDb(id: string): void {
  db.prepare('DELETE FROM seating_students WHERE id = ?').run(id);
}

export function clearSeatingStudentsInDb(
  params: { all: true } | { deptCode: string; semester: number }
): void {
  if ('all' in params) {
    db.prepare('DELETE FROM seating_students').run();
  } else {
    db.prepare('DELETE FROM seating_students WHERE UPPER(dept_code) = ? AND semester = ?').run(
      String(params.deptCode).trim().toUpperCase(),
      Number(params.semester)
    );
  }
}

export function saveSeatingAllocationInDb(input: {
  examMonthYear: string;
  examDate: string;
  examSession: 'FN' | 'AN';
  examType?: string;
  examTime?: string;
  roomListInput?: string;
  rooms: SeatingAllocationState['rooms'];
  updatedAt?: string;
}): SeatingAllocationState {
  const record: SeatingAllocationState = {
    examMonthYear: String(input.examMonthYear).slice(0, 60),
    examDate: String(input.examDate).slice(0, 30),
    examSession: input.examSession === 'FN' ? 'FN' : 'AN',
    examType: String(input.examType || 'ANNA UNIVERSITY THEORY EXAMINATIONS').slice(0, 100),
    examTime: String(input.examTime || '').slice(0, 50),
    roomListInput: String(input.roomListInput || '').slice(0, 500),
    rooms: input.rooms.slice(0, 100),
    updatedAt: input.updatedAt || new Date().toISOString(),
  };

  db.prepare(
    `INSERT INTO seating_allocations
     (id, exam_month_year, exam_date, exam_session, exam_type, exam_time, room_list_input, rooms_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       exam_month_year = excluded.exam_month_year,
       exam_date = excluded.exam_date,
       exam_session = excluded.exam_session,
       exam_type = excluded.exam_type,
       exam_time = excluded.exam_time,
       room_list_input = excluded.room_list_input,
       rooms_json = excluded.rooms_json,
       updated_at = excluded.updated_at`
  ).run(
    'latest',
    record.examMonthYear,
    record.examDate,
    record.examSession,
    record.examType || 'ANNA UNIVERSITY THEORY EXAMINATIONS',
    record.examTime || '',
    record.roomListInput,
    JSON.stringify(record.rooms),
    record.updatedAt
  );

  return record;
}

export function syncSeatingStateInDb(payload: {
  departments?: any[];
  students?: any[];
  allocations?: any;
  merge?: boolean;
  explicitClear?: boolean;
}): SeatingState {
  const { departments, students, allocations, merge, explicitClear } = payload;
  const now = new Date().toISOString();

  runInTransaction(() => {
    if (Array.isArray(departments) && (departments.length > 0 || explicitClear === true)) {
      const incomingDepts = departments
        .map((d: any) => ({
          id: String(d.id || makeSafeId('dept')).slice(0, 128),
          code: String(d.code || '').trim().toUpperCase().slice(0, 24),
          name: String(d.name || '').trim().slice(0, 120),
        }))
        .filter((d) => d.code && d.name);

      if (!merge && (incomingDepts.length > 0 || explicitClear === true)) {
        db.prepare('DELETE FROM seating_departments').run();
      }

      const checkDeptIdConflict = db.prepare(
        'SELECT id FROM seating_departments WHERE id = ? AND UPPER(code) != ?'
      );
      const upsertDept = db.prepare(
        `INSERT INTO seating_departments (id, code, name, sort_order, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(code) DO UPDATE SET name = excluded.name, updated_at = excluded.updated_at`
      );
      incomingDepts.forEach((d, idx) => {
        const safeId = checkDeptIdConflict.get(d.id, d.code) ? makeSafeId('dept') : d.id;
        upsertDept.run(safeId, d.code, d.name, idx, now);
      });
    }

    if (Array.isArray(students) && (students.length > 0 || explicitClear === true)) {
      const incomingStudents = students
        .map((s: any) => ({
          id: String(s.id || makeSafeId('stud')).slice(0, 128),
          deptCode: String(s.deptCode || '').trim().toUpperCase().slice(0, 24),
          semester: Number(s.semester),
          rollNumber: String(s.rollNumber || '').trim().toUpperCase().slice(0, 50),
          studentName: s.studentName ? String(s.studentName).trim().slice(0, 120) : null,
          passedOutYear: s.passedOutYear ? String(s.passedOutYear).trim().slice(0, 20) : null,
        }))
        .filter(
          (s) =>
            s.deptCode &&
            s.rollNumber &&
            Number.isInteger(s.semester) &&
            s.semester >= 1 &&
            s.semester <= 9
        );

      if (!merge && (incomingStudents.length > 0 || explicitClear === true)) {
        db.prepare('DELETE FROM seating_students').run();
      }

      const checkStudIdConflict = db.prepare(
        'SELECT id FROM seating_students WHERE id = ? AND NOT (UPPER(dept_code) = ? AND semester = ? AND UPPER(roll_number) = ?)'
      );
      const upsertStudent = db.prepare(
        `INSERT INTO seating_students (id, dept_code, semester, roll_number, student_name, passed_out_year, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(dept_code, semester, roll_number) DO UPDATE SET
           student_name = COALESCE(excluded.student_name, seating_students.student_name),
           passed_out_year = COALESCE(excluded.passed_out_year, seating_students.passed_out_year),
           updated_at = excluded.updated_at`
      );
      for (const s of incomingStudents) {
        const safeId = checkStudIdConflict.get(s.id, s.deptCode, s.semester, s.rollNumber)
          ? makeSafeId('stud')
          : s.id;
        upsertStudent.run(safeId, s.deptCode, s.semester, s.rollNumber, s.studentName, s.passedOutYear, now);
      }
    }

    if (allocations && Array.isArray(allocations.rooms) && allocations.rooms.length > 0) {
      saveSeatingAllocationInDb({
        examMonthYear: String(allocations.examMonthYear || 'NOV/DEC 2026'),
        examDate: String(allocations.examDate || ''),
        examSession: allocations.examSession === 'FN' ? 'FN' : 'AN',
        examType: String(allocations.examType || 'ANNA UNIVERSITY THEORY EXAMINATIONS'),
        examTime: String(allocations.examTime || ''),
        roomListInput: String(allocations.roomListInput || ''),
        rooms: allocations.rooms,
        updatedAt: allocations.updatedAt || now,
      });
    } else if (allocations === null && explicitClear === true) {
      db.prepare('DELETE FROM seating_allocations WHERE id = ?').run('latest');
    }
  });

  return getSeatingStateFromDb();
}

// --- Seating Portal Authentication DB Operations (scrypt salted password hashing) ---

export interface SeatingAuthRecord {
  loginId: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export function hashPasswordScrypt(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPasswordScrypt(password: string, salt: string, expectedHashHex: string): boolean {
  try {
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHashHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function getSeatingAuthRecordFromDb(): SeatingAuthRecord | null {
  const row = db
    .prepare(
      'SELECT login_id, password_salt, password_hash, created_at, updated_at FROM seating_auth WHERE id = ?'
    )
    .get('primary') as
    | {
        login_id: string;
        password_salt: string;
        password_hash: string;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  if (!row) return null;
  return {
    loginId: row.login_id,
    passwordSalt: row.password_salt,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function claimSeatingAdminInDb(
  loginId: string,
  password: string
): { ok: true; loginId: string } | { ok: false; status: number; error: string } {
  const cleanId = String(loginId || '').trim().toLowerCase().slice(0, 80);
  const cleanPass = String(password || '');

  if (cleanId.length < 3) {
    return { ok: false, status: 400, error: 'Seating ID must be at least 3 characters.' };
  }
  if (cleanPass.length < 6) {
    return { ok: false, status: 400, error: 'Password must be at least 6 characters.' };
  }

  return runInTransaction(() => {
    const existing = db.prepare('SELECT id FROM seating_auth WHERE id = ?').get('primary');
    if (existing) {
      return { ok: false, status: 409, error: 'Seating portal credentials are already configured.' };
    }
    const { salt, hash } = hashPasswordScrypt(cleanPass);
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO seating_auth (id, login_id, password_salt, password_hash, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run('primary', cleanId, salt, hash, now, now);
    return { ok: true, loginId: cleanId };
  });
}


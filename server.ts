/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseBulkDepartments, parseBulkStaff, parseBulkSubjects } from './src/utils/bulkPasteParser.ts';
import {
  DB_FILE_PATH,
  makeSafeId,
  getCatalogFromDb,
  saveCatalogToDb,
  getValuationDaysFromDb,
  upsertValuationDayInDb,
  deleteValuationDayFromDb,
  getSeatingStateFromDb,
  createSeatingDepartmentInDb,
  updateSeatingDepartmentInDb,
  deleteSeatingDepartmentInDb,
  addSeatingStudentsInDb,
  updateSeatingStudentInDb,
  deleteSeatingStudentInDb,
  clearSeatingStudentsInDb,
  saveSeatingAllocationInDb,
  syncSeatingStateInDb,
} from './server/db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));

// Server-Sent Events (SSE) connections list for real-time live synchronization
const sseClients: Response[] = [];

function broadcastUpdate(type: string, payload: unknown) {
  const message = `event: update\ndata: ${JSON.stringify({ type, payload, timestamp: Date.now() })}\n\n`;
  for (let i = sseClients.length - 1; i >= 0; i--) {
    try {
      sseClients[i].write(message);
    } catch {
      sseClients.splice(i, 1);
    }
  }
}

// Keep SSE connections alive across proxies/load balancers
setInterval(() => {
  for (let i = sseClients.length - 1; i >= 0; i--) {
    try {
      sseClients[i].write(': keepalive\n\n');
    } catch {
      sseClients.splice(i, 1);
    }
  }
}, 25000);

// 1. Real-time SSE Endpoint
app.get('/api/events', (req: Request, res: Response) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(': connected\n\n');
  sseClients.push(res);

  req.on('close', () => {
    const index = sseClients.indexOf(res);
    if (index !== -1) sseClients.splice(index, 1);
  });
});

// 2. Central Valuation Authentication Endpoints
app.post('/api/auth/login', (req: Request, res: Response) => {
  const { id, password } = req.body;
  const cleanId = String(id || '').trim().toLowerCase();
  const cleanPass = String(password || '').trim();

  if (cleanId === '1120@jsec' && cleanPass === '1120@_123') {
    return res.json({
      success: true,
      token: `staff-token-${Date.now()}`,
      user: {
        id: 'staff-1120',
        name: 'Staff Evaluator',
        email: '1120@jsec',
        role: 'Faculty Evaluator',
        collegeCode: 'JSEC',
        dept: 'BIOTECH',
        isAdmin: false,
        avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Staff%20JSEC',
      },
    });
  }

  if (
    (cleanId === '1120@admin' && cleanPass === '1120@_admin') ||
    (cleanId === 'admin' && (cleanPass === '1120@_admin' || cleanPass === 'jaya@admin2026'))
  ) {
    return res.json({
      success: true,
      token: `admin-token-${Date.now()}`,
      user: {
        id: 'admin-1120',
        name: 'Valuation Administrator',
        email: '1120@admin',
        role: 'Super Admin',
        collegeCode: 'JEC',
        dept: 'CENTRAL VALUATION CONTROLLER',
        isAdmin: true,
        avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Admin%20Valuation',
      },
    });
  }

  return res.status(401).json({
    success: false,
    message: 'Invalid ID or Password. Please check your credentials and try again.',
  });
});

app.post('/api/auth/admin-login', (req: Request, res: Response) => {
  const { username, password } = req.body;

  const validIds = ['1120@admin', 'admin', 'camp.admin@jaya.edu.in', 'sukesh9116@gmail.com', 'director.acad@jaya.edu.in'];
  const validPasswords = ['1120@_admin', 'jaya@admin2026', 'admin123', 'admin'];

  const cleanUser = String(username || '').trim().toLowerCase();
  const cleanPass = String(password || '').trim();

  if (validIds.includes(cleanUser) && validPasswords.includes(cleanPass)) {
    return res.json({
      success: true,
      token: `admin-token-${Date.now()}`,
      user: {
        id: 'admin-1120',
        name: 'Valuation Administrator',
        email: '1120@admin',
        role: 'Super Admin',
        collegeCode: 'JEC',
        dept: 'CENTRAL VALUATION CONTROLLER',
        isAdmin: true,
        avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Admin%20Valuation',
      },
    });
  }

  return res.status(401).json({
    success: false,
    message: 'Invalid Admin ID or Password.',
  });
});

// 3. Catalog Endpoints (SQLite Project Database)
app.get('/api/catalog', (_req: Request, res: Response) => {
  res.json({ success: true, catalog: getCatalogFromDb() });
});

app.post('/api/catalog/department', (req: Request, res: Response) => {
  const { code, name, collegeCode } = req.body;
  if (!code || !collegeCode) {
    return res.status(400).json({ error: 'Department code and college are required' });
  }

  const catalog = getCatalogFromDb();
  const newDept = {
    id: makeSafeId('dept'),
    code: String(code).toUpperCase().trim(),
    name: String(name || `${code} Department`).trim(),
    collegeCode: String(collegeCode).toUpperCase().trim(),
  };

  catalog.departments.push(newDept);
  saveCatalogToDb(catalog);
  broadcastUpdate('CATALOG_UPDATED', { type: 'department', item: newDept });
  res.json({ success: true, department: newDept });
});

app.post('/api/catalog/subject', (req: Request, res: Response) => {
  const { code, name, dept, collegeCode } = req.body;
  if (!code || !dept || !collegeCode) {
    return res.status(400).json({ error: 'Subject code, department, and college are required' });
  }

  const catalog = getCatalogFromDb();
  const newSub = {
    id: makeSafeId('sub'),
    code: String(code).toUpperCase().trim(),
    name: String(name || code).trim(),
    dept: String(dept).toUpperCase().trim(),
    collegeCode: String(collegeCode).toUpperCase().trim(),
  };

  catalog.subjects.push(newSub);
  saveCatalogToDb(catalog);
  broadcastUpdate('CATALOG_UPDATED', { type: 'subject', item: newSub });
  res.json({ success: true, subject: newSub });
});

app.post('/api/catalog/staff', (req: Request, res: Response) => {
  const { name, dept, collegeCode, email, designation } = req.body;
  if (!name || !dept || !collegeCode) {
    return res.status(400).json({ error: 'Staff name, department, and college are required' });
  }

  const catalog = getCatalogFromDb();
  const newStaff = {
    id: makeSafeId('staff'),
    name: String(name).trim(),
    dept: String(dept).toUpperCase().trim(),
    collegeCode: String(collegeCode).toUpperCase().trim(),
    email: email ? String(email).trim() : undefined,
    designation: designation ? String(designation).trim() : 'Faculty Evaluator',
  };

  catalog.staff.push(newStaff);
  saveCatalogToDb(catalog);
  broadcastUpdate('CATALOG_UPDATED', { type: 'staff', item: newStaff });
  res.json({ success: true, staff: newStaff });
});

app.post('/api/catalog/bulk-import', (req: Request, res: Response) => {
  const { type, rawText, defaultCollege, defaultDept } = req.body;
  if (!rawText || !rawText.trim()) {
    return res.status(400).json({ error: 'Raw text is required' });
  }

  const catalog = getCatalogFromDb();
  let addedCount = 0;

  if (type === 'subjects') {
    const parsed = parseBulkSubjects(rawText, defaultDept || 'CSE', defaultCollege || 'JEC');
    const newItems = parsed.map((p) => ({
      id: makeSafeId('sub'),
      ...p,
    }));
    catalog.subjects.push(...newItems);
    addedCount = newItems.length;
  } else if (type === 'staff') {
    const parsed = parseBulkStaff(rawText, defaultDept || 'CSE', defaultCollege || 'JEC');
    const newItems = parsed.map((p) => ({
      id: makeSafeId('staff'),
      ...p,
    }));
    catalog.staff.push(...newItems);
    addedCount = newItems.length;
  } else if (type === 'departments') {
    const parsed = parseBulkDepartments(rawText, defaultCollege || 'JEC');
    const newItems = parsed.map((p) => ({
      id: makeSafeId('dept'),
      ...p,
    }));
    catalog.departments.push(...newItems);
    addedCount = newItems.length;
  } else {
    return res.status(400).json({ error: 'Invalid bulk import type' });
  }

  saveCatalogToDb(catalog);
  broadcastUpdate('CATALOG_BULK_IMPORTED', { type, addedCount });
  res.json({ success: true, addedCount, catalog });
});

app.delete('/api/catalog/:type/:id', (req: Request, res: Response) => {
  const { type, id } = req.params;
  const catalog = getCatalogFromDb();

  if (type === 'subjects') {
    catalog.subjects = catalog.subjects.filter((s) => s.id !== id);
  } else if (type === 'staff') {
    catalog.staff = catalog.staff.filter((s) => s.id !== id);
  } else if (type === 'departments') {
    catalog.departments = catalog.departments.filter((d) => d.id !== id);
  } else {
    return res.status(400).json({ error: 'Invalid type' });
  }

  saveCatalogToDb(catalog);
  broadcastUpdate('CATALOG_ITEM_DELETED', { type, id });
  res.json({ success: true });
});

// 4. Valuation Days and Records Endpoints (SQLite Project Database)
app.get('/api/valuation/days', (_req: Request, res: Response) => {
  res.json({ success: true, days: getValuationDaysFromDb() });
});

app.post('/api/valuation/days', (req: Request, res: Response) => {
  const updatedDay = req.body;
  if (!updatedDay || !updatedDay.date) {
    return res.status(400).json({ error: 'Valuation day with date is required' });
  }
  upsertValuationDayInDb(updatedDay);
  broadcastUpdate('DAY_UPDATED', updatedDay);
  res.json({ success: true, day: updatedDay });
});

app.delete('/api/valuation/days/:date', (req: Request, res: Response) => {
  const { date } = req.params;
  deleteValuationDayFromDb(date);
  broadcastUpdate('DAY_UPDATED', { deletedDate: date });
  res.json({ success: true });
});

app.post('/api/valuation/record', (req: Request, res: Response) => {
  const { date, record } = req.body || {};
  if (!date || !record || !record.id) {
    return res.status(400).json({ success: false, error: 'Valid date and valuation record with id are required' });
  }
  const days = getValuationDaysFromDb();
  const targetDay = days.find((d) => d.date === date);
  if (!targetDay) {
    return res.status(404).json({ error: 'Valuation day not found' });
  }

  const existingIdx = targetDay.records.findIndex((r) => r.id === record.id);
  if (existingIdx >= 0) {
    targetDay.records[existingIdx] = record;
  } else {
    targetDay.records.push(record);
  }

  upsertValuationDayInDb(targetDay);
  broadcastUpdate('RECORD_UPDATED', { date, record });
  res.json({ success: true, record });
});

app.delete('/api/valuation/record/:date/:recordId', (req: Request, res: Response) => {
  const { date, recordId } = req.params;
  const days = getValuationDaysFromDb();
  const targetDay = days.find((d) => d.date === date);
  if (!targetDay) {
    return res.status(404).json({ error: 'Valuation day not found' });
  }

  targetDay.records = targetDay.records.filter((r) => r.id !== recordId);
  upsertValuationDayInDb(targetDay);
  broadcastUpdate('RECORD_DELETED', { date, recordId });
  res.json({ success: true });
});

// 5. Direct Seating Arrangement Endpoints (SQLite Project Database — No Login Gate)
app.get('/api/seating/state', (_req: Request, res: Response) => {
  res.json({ success: true, state: getSeatingStateFromDb() });
});

app.post('/api/seating/departments', (req: Request, res: Response) => {
  const { id, code, name } = req.body || {};
  const result = createSeatingDepartmentInDb({ id, code, name });
  if (!result.ok) {
    return res.status(result.status).json({ success: false, error: result.error });
  }
  broadcastUpdate('SEATING_UPDATED', { action: 'department_added', department: result.department });
  res.json({ success: true, department: result.department });
});

app.put('/api/seating/departments/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const { code, name } = req.body || {};
  const result = updateSeatingDepartmentInDb(id, { code, name });
  if (!result.ok) {
    return res.status(result.status).json({ success: false, error: result.error });
  }
  broadcastUpdate('SEATING_UPDATED', { action: 'department_updated', department: result.department });
  res.json({ success: true, department: result.department });
});

app.delete('/api/seating/departments/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const { deletedId } = deleteSeatingDepartmentInDb(id);
  broadcastUpdate('SEATING_UPDATED', { action: 'department_deleted', id: deletedId || id });
  res.json({ success: true, deletedId });
});

app.post('/api/seating/students', (req: Request, res: Response) => {
  const incoming = Array.isArray(req.body?.students) ? req.body.students : [];
  const added = addSeatingStudentsInDb(incoming);
  if (added.length > 0) {
    broadcastUpdate('SEATING_UPDATED', { action: 'students_added', count: added.length });
  }
  res.json({ success: true, added });
});

app.put('/api/seating/students/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const { rollNumber, studentName, passedOutYear } = req.body || {};
  const result = updateSeatingStudentInDb(id, { rollNumber, studentName, passedOutYear });
  if (!result.ok) {
    return res.status(result.status).json({ success: false, error: result.error });
  }
  broadcastUpdate('SEATING_UPDATED', { action: 'student_updated', student: result.student });
  res.json({ success: true, student: result.student });
});

app.delete('/api/seating/students/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  deleteSeatingStudentInDb(id);
  broadcastUpdate('SEATING_UPDATED', { action: 'student_deleted', id });
  res.json({ success: true });
});

app.delete('/api/seating/students', (req: Request, res: Response) => {
  const all = req.query.all === 'true';
  if (all) {
    clearSeatingStudentsInDb({ all: true });
    broadcastUpdate('SEATING_UPDATED', { action: 'students_cleared_all' });
    return res.json({ success: true });
  }
  const deptCode = String(req.query.deptCode || '').trim().toUpperCase();
  const semester = Number(req.query.semester);
  if (!deptCode || !Number.isInteger(semester) || semester < 1 || semester > 9) {
    return res.status(400).json({ success: false, error: 'Valid deptCode and semester are required' });
  }
  clearSeatingStudentsInDb({ deptCode, semester });
  broadcastUpdate('SEATING_UPDATED', { action: 'students_cleared_semester', deptCode, semester });
  res.json({ success: true });
});

app.post('/api/seating/allocations', (req: Request, res: Response) => {
  const { examMonthYear, examDate, examSession, examType, examTime, roomListInput, rooms } = req.body || {};
  if (!examMonthYear || !examDate || !Array.isArray(rooms)) {
    return res.status(400).json({ success: false, error: 'Valid allocation payload is required' });
  }
  const saved = saveSeatingAllocationInDb({
    examMonthYear,
    examDate,
    examSession: examSession === 'FN' ? 'FN' : 'AN',
    examType,
    examTime,
    roomListInput,
    rooms,
  });
  broadcastUpdate('SEATING_UPDATED', { action: 'allocations_saved' });
  res.json({ success: true, allocations: saved });
});

app.post('/api/seating/sync', (req: Request, res: Response) => {
  const state = syncSeatingStateInDb(req.body || {});
  broadcastUpdate('SEATING_UPDATED', { action: 'state_synced' });
  res.json({ success: true, state });
});

// JSON error-handling middleware for malformed payloads or unexpected API errors
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(err);
  const status =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : 500;
  const message = err instanceof Error ? err.message : 'Internal server error';
  if (req.path.startsWith('/api/')) {
    return res.status(status).json({ success: false, error: message });
  }
  return res.status(status).send(message);
});

// Vite Middleware for Frontend Serving
async function startServer() {
  const isDev = process.env.NODE_ENV !== 'production';

  if (isDev) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Central Valuation & Seating Server running at http://0.0.0.0:${PORT}`);
    console.log(`Project SQLite database active at ${DB_FILE_PATH}`);
  });
}

startServer();

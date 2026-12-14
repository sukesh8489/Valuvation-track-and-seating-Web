/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import crypto from 'node:crypto';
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
  getSeatingAuthRecordFromDb,
  claimSeatingAdminInDb,
  verifyPasswordScrypt,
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
  const { date, record } = req.body;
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

// 5. Seating Arrangement Authentication (Server-Verified ID & Password + Signed Bearer Sessions)
const SEATING_SESSION_SIGNING_KEY =
  process.env.SEATING_SESSION_SECRET && process.env.SEATING_SESSION_SECRET.trim().length >= 16
    ? process.env.SEATING_SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const SEATING_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const revokedSeatingTokens = new Map<string, number>(); // jti -> expMs
const seatingAuthRateMap = new Map<string, { count: number; resetAt: number }>();

function safeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getEnvSeatingCredentials(): { id: string; pass: string } | null {
  const envPass = (process.env.SEATING_ADMIN_PASS || '').trim();
  if (!envPass) return null;
  const envId = (process.env.SEATING_ADMIN_ID || 'seating@admin').trim().toLowerCase();
  return { id: envId, pass: envPass };
}

function checkSeatingAuthRateLimit(req: Request, res: Response): boolean {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local')
    .split(',')[0]
    .trim();
  const now = Date.now();
  const entry = seatingAuthRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    seatingAuthRateMap.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  entry.count += 1;
  if (entry.count > 20) {
    res.status(429).json({
      success: false,
      message: 'Too many authentication attempts. Please wait a few minutes and try again.',
    });
    return false;
  }
  return true;
}

function signSeatingSessionToken(adminId: string): string {
  const payload = {
    sub: adminId,
    jti: crypto.randomBytes(16).toString('hex'),
    iat: Date.now(),
    exp: Date.now() + SEATING_SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SEATING_SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySeatingSessionToken(
  token: string
): { sub: string; jti: string; exp: number } | null {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SEATING_SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub?: string;
      jti?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.jti || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    if (revokedSeatingTokens.has(parsed.jti)) {
      return null;
    }
    return { sub: parsed.sub, jti: parsed.jti, exp: parsed.exp };
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string {
  const header = String(req.headers.authorization || '').trim();
  if (!header.toLowerCase().startsWith('bearer ')) return '';
  return header.slice(7).trim();
}

function requireSeatingAuth(req: Request, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  const session = verifySeatingSessionToken(token);
  if (!session) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in to the Seating Arrangement Portal.',
    });
  }
  (req as Request & { seatingAdminId?: string }).seatingAdminId = session.sub;
  next();
}

// Periodically prune expired revoked tokens
setInterval(() => {
  const now = Date.now();
  for (const [jti, exp] of revokedSeatingTokens.entries()) {
    if (now > exp) revokedSeatingTokens.delete(jti);
  }
}, 30 * 60 * 1000);

app.get('/api/seating/auth/status', (_req: Request, res: Response) => {
  const envCreds = getEnvSeatingCredentials();
  if (envCreds) {
    return res.json({ success: true, configured: true, source: 'env' });
  }
  const dbRecord = getSeatingAuthRecordFromDb();
  if (dbRecord) {
    return res.json({ success: true, configured: true, source: 'db' });
  }
  return res.json({ success: true, configured: false, source: 'none' });
});

app.post('/api/seating/auth/setup', (req: Request, res: Response) => {
  if (!checkSeatingAuthRateLimit(req, res)) return;

  if (getEnvSeatingCredentials()) {
    return res.status(409).json({
      success: false,
      message: 'Seating portal credentials are managed by server environment configuration.',
    });
  }

  const loginId = String(req.body?.id || '').trim();
  const password = String(req.body?.password || '');

  const claimed = claimSeatingAdminInDb(loginId, password);
  if (!claimed.ok) {
    return res.status(claimed.status).json({
      success: false,
      message: claimed.error,
    });
  }

  const token = signSeatingSessionToken(claimed.loginId);
  return res.json({
    success: true,
    token,
    adminId: claimed.loginId,
  });
});

app.post('/api/seating/auth/login', (req: Request, res: Response) => {
  if (!checkSeatingAuthRateLimit(req, res)) return;

  const cleanId = String(req.body?.id || '').trim().toLowerCase();
  const rawPass = String(req.body?.password || '');

  if (!cleanId || !rawPass) {
    return res.status(400).json({
      success: false,
      message: 'Please enter both Seating ID and Password.',
    });
  }

  // Configured env credentials always override any claimed DB hash
  const envCreds = getEnvSeatingCredentials();
  if (envCreds) {
    const idOk = safeStringEqual(cleanId, envCreds.id);
    const passOk = safeStringEqual(rawPass, envCreds.pass);
    if (idOk && passOk) {
      const token = signSeatingSessionToken(envCreds.id);
      return res.json({ success: true, token, adminId: envCreds.id });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid Seating ID or Password.',
    });
  }

  const dbRecord = getSeatingAuthRecordFromDb();
  if (!dbRecord) {
    return res.status(409).json({
      success: false,
      needsSetup: true,
      message: 'Seating portal credentials have not been set up yet.',
    });
  }

  const idOk = safeStringEqual(cleanId, dbRecord.loginId.trim().toLowerCase());
  const passOk = verifyPasswordScrypt(rawPass, dbRecord.passwordSalt, dbRecord.passwordHash);

  if (idOk && passOk) {
    const token = signSeatingSessionToken(dbRecord.loginId);
    return res.json({ success: true, token, adminId: dbRecord.loginId });
  }

  return res.status(401).json({
    success: false,
    message: 'Invalid Seating ID or Password.',
  });
});

app.get('/api/seating/auth/me', requireSeatingAuth, (req: Request, res: Response) => {
  const adminId = (req as Request & { seatingAdminId?: string }).seatingAdminId || '';
  return res.json({ success: true, authenticated: true, adminId });
});

app.post('/api/seating/auth/logout', (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  const session = verifySeatingSessionToken(token);
  if (session) {
    revokedSeatingTokens.set(session.jti, session.exp);
  }
  return res.json({ success: true });
});

// 6. Seating Arrangement Database Endpoints (Protected + SQLite Project Database + Live SSE Sync)
app.get('/api/seating/state', requireSeatingAuth, (_req: Request, res: Response) => {
  res.json({ success: true, state: getSeatingStateFromDb() });
});

app.post('/api/seating/departments', requireSeatingAuth, (req: Request, res: Response) => {
  const result = createSeatingDepartmentInDb({
    id: req.body?.id,
    code: req.body?.code,
    name: req.body?.name,
  });
  if (!result.ok) {
    return res.status(result.status).json({ success: false, error: result.error });
  }

  const state = getSeatingStateFromDb();
  broadcastUpdate('SEATING_UPDATED', { action: 'dept_created' });
  res.json({ success: true, department: result.department, state });
});

app.put('/api/seating/departments/:id', requireSeatingAuth, (req: Request, res: Response) => {
  const result = updateSeatingDepartmentInDb(req.params.id, {
    code: req.body?.code,
    name: req.body?.name,
  });
  if (!result.ok) {
    return res.status(result.status).json({ success: false, error: result.error });
  }

  const state = getSeatingStateFromDb();
  broadcastUpdate('SEATING_UPDATED', { action: 'dept_updated' });
  res.json({ success: true, department: result.department, state });
});

app.delete('/api/seating/departments/:id', requireSeatingAuth, (req: Request, res: Response) => {
  const { deletedId } = deleteSeatingDepartmentInDb(req.params.id);
  const state = getSeatingStateFromDb();
  if (deletedId) {
    broadcastUpdate('SEATING_UPDATED', { action: 'dept_deleted', deletedId });
  }
  res.json({ success: true, state });
});

app.post('/api/seating/students', requireSeatingAuth, (req: Request, res: Response) => {
  const incomingList = Array.isArray(req.body?.students) ? req.body.students : [req.body];
  const added = addSeatingStudentsInDb(incomingList);
  const state = getSeatingStateFromDb();
  broadcastUpdate('SEATING_UPDATED', { action: 'students_added', addedCount: added.length });
  res.json({ success: true, added, state });
});

app.put('/api/seating/students/:id', requireSeatingAuth, (req: Request, res: Response) => {
  const result = updateSeatingStudentInDb(req.params.id, {
    rollNumber: req.body?.rollNumber,
    studentName: req.body?.studentName,
    passedOutYear: req.body?.passedOutYear,
  });
  if (!result.ok) {
    return res.status(result.status).json({ success: false, error: result.error });
  }

  const state = getSeatingStateFromDb();
  broadcastUpdate('SEATING_UPDATED', { action: 'student_updated' });
  res.json({ success: true, student: result.student, state });
});

app.delete('/api/seating/students/:id', requireSeatingAuth, (req: Request, res: Response) => {
  deleteSeatingStudentInDb(req.params.id);
  const state = getSeatingStateFromDb();
  broadcastUpdate('SEATING_UPDATED', { action: 'student_deleted', deletedId: req.params.id });
  res.json({ success: true, state });
});

app.delete('/api/seating/students', requireSeatingAuth, (req: Request, res: Response) => {
  const { all, deptCode, semester } = req.query;

  if (all === 'true') {
    clearSeatingStudentsInDb({ all: true });
  } else if (deptCode && semester) {
    clearSeatingStudentsInDb({ deptCode: String(deptCode), semester: Number(semester) });
  } else {
    return res.status(400).json({ success: false, error: 'Specify all=true or deptCode & semester' });
  }

  const state = getSeatingStateFromDb();
  broadcastUpdate('SEATING_UPDATED', { action: 'students_cleared' });
  res.json({ success: true, state });
});

app.post('/api/seating/allocations', requireSeatingAuth, (req: Request, res: Response) => {
  const { examMonthYear, examDate, examSession, examType, examTime, roomListInput, rooms } = req.body || {};
  if (!examMonthYear || !examDate || !Array.isArray(rooms)) {
    return res.status(400).json({ success: false, error: 'Invalid seating allocation payload' });
  }

  const allocations = saveSeatingAllocationInDb({
    examMonthYear,
    examDate,
    examSession,
    examType,
    examTime,
    roomListInput,
    rooms,
  });

  const state = getSeatingStateFromDb();
  broadcastUpdate('SEATING_UPDATED', { action: 'allocations_saved' });
  res.json({ success: true, allocations, state });
});

app.post('/api/seating/sync', requireSeatingAuth, (req: Request, res: Response) => {
  const state = syncSeatingStateInDb(req.body || {});
  broadcastUpdate('SEATING_UPDATED', { action: 'cloud_synced' });
  res.json({ success: true, state });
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

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CatalogDepartment, CatalogStaff, CatalogState, CatalogSubject, DailyValuationDay, FacultyValuationRecord, UserProfile } from '../types/valuation';
import { INITIAL_CATALOG } from '../data/initialCatalog';
import { INITIAL_VALUATION_DAYS } from '../data/initialData';
import { authenticateWithIdAndPass } from '../utils/authCredentials';
import { parseBulkDepartments, parseBulkStaff, parseBulkSubjects } from '../utils/bulkPasteParser';

const BASE_URL = '';

export interface SeatingDepartmentDto {
  id: string;
  code: string;
  name: string;
}

export interface SeatingStudentDto {
  id: string;
  deptCode: string;
  semester: number;
  rollNumber: string;
  studentName?: string;
  passedOutYear?: string;
}

export interface SeatingRoomAllocationDto {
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
}

export interface SeatingAllocationStateDto {
  examMonthYear: string;
  examDate: string;
  examSession: 'FN' | 'AN';
  examType?: string;
  examTime?: string;
  roomListInput: string;
  rooms: SeatingRoomAllocationDto[];
  updatedAt?: string;
}

export interface SeatingBackendState {
  departments: SeatingDepartmentDto[];
  students: SeatingStudentDto[];
  allocations: SeatingAllocationStateDto | null;
}

export async function loginUser(
  id: string,
  password: string
): Promise<{ success: boolean; user?: UserProfile; message?: string }> {
  try {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, password }),
    });
    return await res.json();
  } catch (err) {
    console.warn('API login fallback:', err);
    return authenticateWithIdAndPass(id, password);
  }
}

export async function loginAdmin(
  username: string,
  password: string
): Promise<{ success: boolean; user?: UserProfile; message?: string }> {
  try {
    const res = await fetch(`${BASE_URL}/api/auth/admin-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    return await res.json();
  } catch (err) {
    console.warn('Backend login fallback:', err);
    const cleanUser = String(username || '').trim().toLowerCase();
    const cleanPass = String(password || '').trim();

    if (
      (cleanUser === '1120@admin' && cleanPass === '1120@_admin') ||
      (cleanUser === 'admin' && (cleanPass === '1120@_admin' || cleanPass === 'jaya@admin2026'))
    ) {
      return {
        success: true,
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
      };
    }
    return { success: false, message: 'Invalid Admin ID or Password' };
  }
}

export async function fetchCatalog(): Promise<CatalogState> {
  try {
    const res = await fetch(`${BASE_URL}/api/catalog`);
    const data = await res.json();
    if (data.success && data.catalog) {
      return data.catalog;
    }
  } catch (err) {
    console.warn('Catalog fetch fallback:', err);
  }
  const cached = localStorage.getItem('valuatrack_catalog');
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }
  return INITIAL_CATALOG;
}

export async function addDepartment(dept: Omit<CatalogDepartment, 'id'>): Promise<CatalogDepartment | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/catalog/department`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dept),
    });
    const data = await res.json();
    if (data.success) return data.department;
  } catch (err) {
    console.warn('Add dept fallback:', err);
  }
  return {
    id: `dept-${Date.now()}`,
    ...dept,
  };
}

export async function addSubject(subject: Omit<CatalogSubject, 'id'>): Promise<CatalogSubject | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/catalog/subject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subject),
    });
    const data = await res.json();
    if (data.success) return data.subject;
  } catch (err) {
    console.warn('Add subject fallback:', err);
  }
  return {
    id: `sub-${Date.now()}`,
    ...subject,
  };
}

export async function addStaff(staff: Omit<CatalogStaff, 'id'>): Promise<CatalogStaff | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/catalog/staff`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(staff),
    });
    const data = await res.json();
    if (data.success) return data.staff;
  } catch (err) {
    console.warn('Add staff fallback:', err);
  }
  return {
    id: `staff-${Date.now()}`,
    ...staff,
  };
}

export async function bulkImportCatalog(
  type: 'subjects' | 'staff' | 'departments',
  rawText: string,
  defaultCollege: string,
  defaultDept?: string,
  currentCatalog?: CatalogState
): Promise<{ success: boolean; addedCount: number; catalog?: CatalogState }> {
  try {
    const res = await fetch(`${BASE_URL}/api/catalog/bulk-import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, rawText, defaultCollege, defaultDept }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data.success === 'boolean') return data;
    }
  } catch (err) {
    console.warn('Bulk import fallback:', err);
  }

  // Client-side fallback for static deployments without Express
  const baseCatalog: CatalogState = currentCatalog
    ? {
        subjects: [...currentCatalog.subjects],
        staff: [...currentCatalog.staff],
        departments: [...currentCatalog.departments],
      }
    : {
        subjects: [...INITIAL_CATALOG.subjects],
        staff: [...INITIAL_CATALOG.staff],
        departments: [...INITIAL_CATALOG.departments],
      };

  const now = Date.now();
  let addedCount = 0;

  if (type === 'subjects') {
    const parsed = parseBulkSubjects(rawText, defaultDept || 'CSE', defaultCollege || 'JEC');
    const newItems = parsed.map((p, idx) => ({ id: `sub-${now}-${idx}`, ...p }));
    baseCatalog.subjects.push(...newItems);
    addedCount = newItems.length;
  } else if (type === 'staff') {
    const parsed = parseBulkStaff(rawText, defaultDept || 'CSE', defaultCollege || 'JEC');
    const newItems = parsed.map((p, idx) => ({ id: `staff-${now}-${idx}`, ...p }));
    baseCatalog.staff.push(...newItems);
    addedCount = newItems.length;
  } else if (type === 'departments') {
    const parsed = parseBulkDepartments(rawText, defaultCollege || 'JEC');
    const newItems = parsed.map((p, idx) => ({ id: `dept-${now}-${idx}`, ...p }));
    baseCatalog.departments.push(...newItems);
    addedCount = newItems.length;
  }

  return { success: addedCount > 0, addedCount, catalog: baseCatalog };
}

export async function deleteCatalogItem(type: 'subjects' | 'staff' | 'departments', id: string): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/api/catalog/${type}/${id}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    return !!data.success;
  } catch (err) {
    console.warn('Delete catalog item fallback:', err);
    return true;
  }
}

export async function fetchValuationDays(): Promise<DailyValuationDay[]> {
  try {
    const res = await fetch(`${BASE_URL}/api/valuation/days`);
    const data = await res.json();
    if (data.success && data.days) {
      return data.days;
    }
  } catch (err) {
    console.warn('Days fetch fallback:', err);
  }
  const cached = localStorage.getItem('valuatrack_days');
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }
  return INITIAL_VALUATION_DAYS;
}

export async function saveValuationDay(day: DailyValuationDay): Promise<void> {
  try {
    await fetch(`${BASE_URL}/api/valuation/days`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(day),
    });
  } catch (err) {
    console.warn('Save day fallback:', err);
  }
}

export async function deleteValuationDay(date: string): Promise<void> {
  try {
    await fetch(`${BASE_URL}/api/valuation/days/${encodeURIComponent(date)}`, {
      method: 'DELETE',
    });
  } catch (err) {
    console.warn('Delete day fallback:', err);
  }
}

export async function saveValuationRecord(date: string, record: FacultyValuationRecord): Promise<void> {
  try {
    await fetch(`${BASE_URL}/api/valuation/record`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date, record }),
    });
  } catch (err) {
    console.warn('Save record fallback:', err);
  }
}

export async function deleteValuationRecord(date: string, recordId: string): Promise<void> {
  try {
    await fetch(`${BASE_URL}/api/valuation/record/${encodeURIComponent(date)}/${encodeURIComponent(recordId)}`, {
      method: 'DELETE',
    });
  } catch (err) {
    console.warn('Delete record fallback:', err);
  }
}

export function subscribeToRealtimeEvents(
  onEvent: (event: { type: string; payload: any }) => void,
  onReconnect?: () => void
): () => void {
  let eventSource: EventSource | null = null;
  let closed = false;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let hasConnectedOnce = false;
  let consecutiveFailures = 0;

  const connect = () => {
    if (closed) return;
    try {
      eventSource = new EventSource('/api/events');
      eventSource.onopen = () => {
        consecutiveFailures = 0;
        if (hasConnectedOnce && onReconnect) {
          onReconnect();
        }
        hasConnectedOnce = true;
      };
      eventSource.addEventListener('update', (e) => {
        try {
          const parsed = JSON.parse((e as MessageEvent).data);
          onEvent(parsed);
        } catch (err) {
          console.error('Error parsing SSE event:', err);
        }
      });
      eventSource.onerror = () => {
        eventSource?.close();
        eventSource = null;
        consecutiveFailures += 1;
        // Stop retrying if SSE endpoint is absent (e.g., static hosting without Express)
        if (!hasConnectedOnce && consecutiveFailures >= 3) {
          return;
        }
        if (!closed) {
          const delay = Math.min(30000, 2500 * Math.pow(1.5, Math.min(consecutiveFailures - 1, 5)));
          retryTimer = setTimeout(connect, delay);
        }
      };
    } catch {
      consecutiveFailures += 1;
      if (!closed && (hasConnectedOnce || consecutiveFailures < 3)) {
        retryTimer = setTimeout(connect, 2500);
      }
    }
  };

  connect();

  return () => {
    closed = true;
    if (retryTimer) clearTimeout(retryTimer);
    eventSource?.close();
  };
}

// Direct Seating Arrangement API helpers (gracefully no-op on static deployments without Express)
export async function fetchSeatingState(): Promise<SeatingBackendState | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/state`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.success && data?.state) {
      return data.state as SeatingBackendState;
    }
  } catch {}
  return null;
}

export async function createSeatingDepartmentApi(dept: {
  id?: string;
  code: string;
  name: string;
}): Promise<SeatingDepartmentDto | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/departments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dept),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.success && data?.department) return data.department;
  } catch {}
  return null;
}

export async function updateSeatingDepartmentApi(
  id: string,
  dept: { code: string; name: string }
): Promise<SeatingDepartmentDto | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/departments/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dept),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.success && data?.department) return data.department;
  } catch {}
  return null;
}

export async function deleteSeatingDepartmentApi(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/departments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function addSeatingStudentsApi(
  students: (Omit<SeatingStudentDto, 'id'> & { id?: string })[]
): Promise<SeatingStudentDto[] | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ students }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.success && Array.isArray(data?.added)) return data.added;
  } catch {}
  return null;
}

export async function updateSeatingStudentApi(
  id: string,
  input: { rollNumber?: string; studentName?: string; passedOutYear?: string }
): Promise<SeatingStudentDto | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/students/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.success && data?.student) return data.student;
  } catch {}
  return null;
}

export async function deleteSeatingStudentApi(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/students/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function clearSeatingStudentsApi(
  params: { all: true } | { deptCode: string; semester: number }
): Promise<boolean> {
  try {
    const query =
      'all' in params
        ? 'all=true'
        : `deptCode=${encodeURIComponent(params.deptCode)}&semester=${encodeURIComponent(String(params.semester))}`;
    const res = await fetch(`${BASE_URL}/api/seating/students?${query}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function saveSeatingAllocationsApi(
  payload: SeatingAllocationStateDto
): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/allocations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncSeatingStateApi(payload: {
  departments?: SeatingDepartmentDto[];
  students?: SeatingStudentDto[];
  allocations?: SeatingAllocationStateDto | null;
  merge?: boolean;
  explicitClear?: boolean;
}): Promise<SeatingBackendState | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.success && data?.state) return data.state as SeatingBackendState;
  } catch {}
  return null;
}


/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CatalogDepartment, CatalogStaff, CatalogState, CatalogSubject, DailyValuationDay, FacultyValuationRecord, UserProfile } from '../types/valuation';
import { INITIAL_CATALOG } from '../data/initialCatalog';
import { INITIAL_VALUATION_DAYS } from '../data/initialData';
import { authenticateWithIdAndPass } from '../utils/authCredentials';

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
  defaultDept?: string
): Promise<{ success: boolean; addedCount: number; catalog?: CatalogState }> {
  try {
    const res = await fetch(`${BASE_URL}/api/catalog/bulk-import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, rawText, defaultCollege, defaultDept }),
    });
    return await res.json();
  } catch (err) {
    console.warn('Bulk import fallback:', err);
    return { success: false, addedCount: 0 };
  }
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

// --- Seating Arrangement Auth (In-Memory Bearer Session — never stored in localStorage/sessionStorage) ---

let seatingAuthToken: string | null = null;
const seatingUnauthorizedListeners = new Set<() => void>();

export function setSeatingAuthToken(token: string | null): void {
  seatingAuthToken = token && token.trim() ? token.trim() : null;
}

export function getSeatingAuthToken(): string | null {
  return seatingAuthToken;
}

export function subscribeSeatingUnauthorized(listener: () => void): () => void {
  seatingUnauthorizedListeners.add(listener);
  return () => {
    seatingUnauthorizedListeners.delete(listener);
  };
}

function buildSeatingHeaders(includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (seatingAuthToken) {
    headers['Authorization'] = `Bearer ${seatingAuthToken}`;
  }
  return headers;
}

function handleSeatingAuthFailure(res: Response): boolean {
  if (res.status === 401) {
    seatingAuthToken = null;
    for (const listener of seatingUnauthorizedListeners) {
      try {
        listener();
      } catch {}
    }
    return true;
  }
  return false;
}

export async function fetchSeatingAuthStatus(): Promise<{
  configured: boolean;
  source: 'env' | 'db' | 'none';
}> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/auth/status`, { cache: 'no-store' });
    const data = await res.json();
    if (data && typeof data.configured === 'boolean') {
      return {
        configured: data.configured,
        source: data.source === 'env' || data.source === 'db' ? data.source : 'none',
      };
    }
  } catch (err) {
    console.warn('Seating auth status error:', err);
  }
  return { configured: true, source: 'none' };
}

export async function setupSeatingAdmin(
  id: string,
  password: string
): Promise<{ success: boolean; token?: string; adminId?: string; message?: string }> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, password }),
    });
    const data = await res.json();
    if (data.success && data.token) {
      setSeatingAuthToken(data.token);
    }
    return data;
  } catch {
    return { success: false, message: 'Unable to reach server. Please try again.' };
  }
}

export async function loginSeatingAdmin(
  id: string,
  password: string
): Promise<{ success: boolean; token?: string; adminId?: string; needsSetup?: boolean; message?: string }> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, password }),
    });
    const data = await res.json();
    if (data.success && data.token) {
      setSeatingAuthToken(data.token);
    }
    return data;
  } catch {
    return { success: false, message: 'Authentication error. Please check your connection.' };
  }
}

export async function logoutSeatingAdmin(): Promise<void> {
  try {
    if (seatingAuthToken) {
      await fetch(`${BASE_URL}/api/seating/auth/logout`, {
        method: 'POST',
        headers: buildSeatingHeaders(false),
      });
    }
  } catch {
    // Clear local in-memory token regardless of network error
  } finally {
    setSeatingAuthToken(null);
  }
}

// --- Seating Arrangement Live Backend API ---

export async function fetchSeatingState(): Promise<SeatingBackendState | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/state`, {
      cache: 'no-store',
      headers: buildSeatingHeaders(false),
    });
    if (handleSeatingAuthFailure(res)) return null;
    const data = await res.json();
    if (data.success && data.state) {
      return data.state;
    }
  } catch (err) {
    console.warn('Seating state fetch error:', err);
  }
  return null;
}

export async function createSeatingDepartmentApi(dept: {
  id?: string;
  code: string;
  name: string;
}): Promise<{ success: boolean; department?: SeatingDepartmentDto; state?: SeatingBackendState; error?: string }> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/departments`, {
      method: 'POST',
      headers: buildSeatingHeaders(true),
      body: JSON.stringify(dept),
    });
    if (handleSeatingAuthFailure(res)) return { success: false, error: 'Session expired. Please sign in again.' };
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to fetch' };
  }
}

export async function updateSeatingDepartmentApi(
  id: string,
  dept: { code: string; name: string }
): Promise<{ success: boolean; department?: SeatingDepartmentDto; state?: SeatingBackendState; error?: string }> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/departments/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: buildSeatingHeaders(true),
      body: JSON.stringify(dept),
    });
    if (handleSeatingAuthFailure(res)) return { success: false, error: 'Session expired. Please sign in again.' };
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to fetch' };
  }
}

export async function deleteSeatingDepartmentApi(
  id: string
): Promise<{ success: boolean; state?: SeatingBackendState; error?: string }> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/departments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: buildSeatingHeaders(false),
    });
    if (handleSeatingAuthFailure(res)) return { success: false, error: 'Session expired. Please sign in again.' };
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to fetch' };
  }
}

export async function addSeatingStudentsApi(
  students: {
    id?: string;
    deptCode: string;
    semester: number;
    rollNumber: string;
    studentName?: string;
    passedOutYear?: string;
  }[]
): Promise<{ success: boolean; added?: SeatingStudentDto[]; state?: SeatingBackendState; error?: string }> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/students`, {
      method: 'POST',
      headers: buildSeatingHeaders(true),
      body: JSON.stringify({ students }),
    });
    if (handleSeatingAuthFailure(res)) return { success: false, error: 'Session expired. Please sign in again.' };
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to fetch' };
  }
}

export async function updateSeatingStudentApi(
  id: string,
  data: { rollNumber: string; studentName?: string; passedOutYear?: string }
): Promise<{ success: boolean; student?: SeatingStudentDto; state?: SeatingBackendState; error?: string }> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/students/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: buildSeatingHeaders(true),
      body: JSON.stringify(data),
    });
    if (handleSeatingAuthFailure(res)) return { success: false, error: 'Session expired. Please sign in again.' };
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to fetch' };
  }
}

export async function deleteSeatingStudentApi(
  id: string
): Promise<{ success: boolean; state?: SeatingBackendState; error?: string }> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/students/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: buildSeatingHeaders(false),
    });
    if (handleSeatingAuthFailure(res)) return { success: false, error: 'Session expired. Please sign in again.' };
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to fetch' };
  }
}

export async function clearSeatingStudentsApi(
  params: { all: true } | { deptCode: string; semester: number }
): Promise<{ success: boolean; state?: SeatingBackendState; error?: string }> {
  try {
    const query =
      'all' in params
        ? 'all=true'
        : `deptCode=${encodeURIComponent(params.deptCode)}&semester=${encodeURIComponent(String(params.semester))}`;
    const res = await fetch(`${BASE_URL}/api/seating/students?${query}`, {
      method: 'DELETE',
      headers: buildSeatingHeaders(false),
    });
    if (handleSeatingAuthFailure(res)) return { success: false, error: 'Session expired. Please sign in again.' };
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to fetch' };
  }
}

export async function saveSeatingAllocationsApi(
  allocation: SeatingAllocationStateDto
): Promise<{ success: boolean; state?: SeatingBackendState; error?: string }> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/allocations`, {
      method: 'POST',
      headers: buildSeatingHeaders(true),
      body: JSON.stringify(allocation),
    });
    if (handleSeatingAuthFailure(res)) return { success: false, error: 'Session expired. Please sign in again.' };
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to fetch' };
  }
}

export async function syncSeatingStateApi(
  state: Partial<SeatingBackendState> & { merge?: boolean; explicitClear?: boolean }
): Promise<{ success: boolean; state?: SeatingBackendState; error?: string }> {
  try {
    const res = await fetch(`${BASE_URL}/api/seating/sync`, {
      method: 'POST',
      headers: buildSeatingHeaders(true),
      body: JSON.stringify(state),
    });
    if (handleSeatingAuthFailure(res)) return { success: false, error: 'Session expired. Please sign in again.' };
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to fetch' };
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

  const connect = () => {
    if (closed) return;
    try {
      eventSource = new EventSource('/api/events');
      eventSource.onopen = () => {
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
        if (!closed) {
          retryTimer = setTimeout(connect, 2500);
        }
      };
    } catch {
      if (!closed) {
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

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  enableNetwork,
  doc,
  getDocFromServer,
  collection,
  query,
  limit,
  setDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const env = import.meta.env;
const cleanEnv = (val: unknown) => (typeof val === 'string' ? val.trim() : '');
const envApiKey = cleanEnv(env.VITE_FIREBASE_API_KEY);
const envProjectId = cleanEnv(env.VITE_FIREBASE_PROJECT_ID);
const envAuthDomain = cleanEnv(env.VITE_FIREBASE_AUTH_DOMAIN);
const envStorageBucket = cleanEnv(env.VITE_FIREBASE_STORAGE_BUCKET);
const envMessagingSenderId = cleanEnv(env.VITE_FIREBASE_MESSAGING_SENDER_ID);
const envAppId = cleanEnv(env.VITE_FIREBASE_APP_ID);
const envDatabaseId = cleanEnv(env.VITE_FIREBASE_DATABASE_ID);

// Only override firebase-applet-config.json when valid Firebase credentials are explicitly provided
const isValidFirebaseApiKey = /^AIza[0-9A-Za-z_-]{25,}$/.test(envApiKey);
const isValidFirebaseProjectId = /^[a-z][a-z0-9-]{4,29}$/.test(envProjectId);
const hasCustomFirebaseEnv = isValidFirebaseApiKey && isValidFirebaseProjectId;

const resolvedFirebaseConfig = hasCustomFirebaseEnv
  ? {
      apiKey: envApiKey,
      authDomain: envAuthDomain.includes('.') ? envAuthDomain : `${envProjectId}.firebaseapp.com`,
      projectId: envProjectId,
      storageBucket: envStorageBucket.includes('.') ? envStorageBucket : `${envProjectId}.firebasestorage.app`,
      messagingSenderId: envMessagingSenderId,
      appId: envAppId,
      firestoreDatabaseId: envDatabaseId || '(default)',
    }
  : firebaseConfig;

export const activeFirebaseProjectId = resolvedFirebaseConfig.projectId;
export const firebaseAuthSettingsUrl = `https://console.firebase.google.com/project/${resolvedFirebaseConfig.projectId}/authentication/settings`;

const app = !getApps().length ? initializeApp(resolvedFirebaseConfig) : getApps()[0];

function createFirestoreInstance() {
  const databaseId = resolvedFirebaseConfig.firestoreDatabaseId || undefined;
  try {
    const settings =
      typeof window !== 'undefined'
        ? { experimentalForceLongPolling: true, ignoreUndefinedProperties: true }
        : { ignoreUndefinedProperties: true };
    return initializeFirestore(app, settings, databaseId);
  } catch {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }

  const probe = async () => {
    await getDocFromServer(doc(db, 'test', 'connection'));
  };

  try {
    await probe();
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      try {
        await enableNetwork(db);
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await probe();
        return true;
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline') &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
        ) {
          console.error('Please check your Firebase configuration.');
          return false;
        }
        return true;
      }
    }
    return true;
  }
}

testFirestoreConnection();

export function sanitizeFirestoreId(rawId: string, prefix: string): string {
  const cleaned = String(rawId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : `${prefix}-${Date.now()}`;
}

export interface GoogleSignInResult {
  success: boolean;
  user?: User;
  cancelled?: boolean;
  unauthorizedDomain?: string;
  message?: string;
}

let pendingGoogleSignIn: Promise<GoogleSignInResult> | null = null;

export async function signInWithGoogle(): Promise<GoogleSignInResult> {
  if (pendingGoogleSignIn) {
    return pendingGoogleSignIn;
  }

  pendingGoogleSignIn = (async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return { success: true, user: result.user };
    } catch (err: any) {
      const code = typeof err?.code === 'string' ? err.code : '';
      if (code === 'auth/cancelled-popup-request') {
        return { success: false, cancelled: true, message: '' };
      }
      if (code === 'auth/popup-closed-by-user') {
        return {
          success: false,
          cancelled: true,
          message: 'Sign-in window was closed before completing.',
        };
      }
      if (code === 'auth/popup-blocked') {
        return {
          success: false,
          message: 'Sign-in popup was blocked by your browser. Please allow popups and try again.',
        };
      }
      if (code === 'auth/network-request-failed') {
        return {
          success: false,
          message: 'Network error during Google Sign-In. Please check your connection and try again.',
        };
      }
      if (code === 'auth/unauthorized-domain') {
        const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
        return {
          success: false,
          unauthorizedDomain: currentHost || undefined,
          message: currentHost
            ? `Domain "${currentHost}" is not authorized in Firebase Auth (project: ${activeFirebaseProjectId}). Add "${currentHost}" under Firebase Console → Authentication → Settings → Authorized domains.`
            : `This domain is not authorized for Google Sign-In in Firebase (project: ${activeFirebaseProjectId}).`,
        };
      }
      console.warn('Google Sign-In failed:', code || err?.message || err);
      return { success: false, message: err?.message || 'Google Sign-In failed.' };
    } finally {
      pendingGoogleSignIn = null;
    }
  })();

  return pendingGoogleSignIn;
}

export async function logoutFirebase() {
  try {
    await signOut(auth);
    return { success: true };
  } catch (err: any) {
    return { success: false, message: err.message };
  }
}

export function subscribeFirebaseAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export interface FirestoreSeatingDept {
  id: string;
  code: string;
  name: string;
}

export interface FirestoreSeatingStudent {
  id: string;
  deptCode: string;
  semester: number;
  rollNumber: string;
  studentName?: string;
  passedOutYear?: string;
}

export interface FirestoreSeatingAllocation {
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
  updatedAt?: string;
}

export async function saveSeatingDeptToFirestore(dept: FirestoreSeatingDept): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const docId = sanitizeFirestoreId(dept.id, 'dept');
  const path = `seating_departments/${docId}`;
  try {
    await setDoc(doc(db, 'seating_departments', docId), {
      code: String(dept.code).trim().toUpperCase().slice(0, 24),
      name: String(dept.name).trim().slice(0, 120),
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveSeatingDeptsBatchToFirestore(
  depts: FirestoreSeatingDept[]
): Promise<void> {
  const user = auth.currentUser;
  if (!user || depts.length === 0) return;

  const chunkSize = 400;
  for (let i = 0; i < depts.length; i += chunkSize) {
    const chunk = depts.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const dept of chunk) {
      const docId = sanitizeFirestoreId(dept.id, 'dept');
      const code = String(dept.code || '').trim().toUpperCase().slice(0, 24);
      const name = String(dept.name || '').trim().slice(0, 120);
      if (!code || !name) continue;
      batch.set(doc(db, 'seating_departments', docId), {
        code,
        name,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'seating_departments');
    }
  }
}

export async function deleteSeatingDeptFromFirestore(deptId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const docId = sanitizeFirestoreId(deptId, 'dept');
  const path = `seating_departments/${docId}`;
  try {
    await deleteDoc(doc(db, 'seating_departments', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSeatingStudentToFirestore(student: FirestoreSeatingStudent): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const docId = sanitizeFirestoreId(student.id, 'stud');
  const path = `seating_students/${docId}`;
  try {
    const payload: Record<string, unknown> = {
      deptCode: String(student.deptCode).trim().toUpperCase().slice(0, 24),
      semester: Math.min(9, Math.max(1, Math.trunc(Number(student.semester) || 1))),
      rollNumber: String(student.rollNumber).trim().toUpperCase().slice(0, 50),
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };
    if (student.studentName) {
      payload.studentName = String(student.studentName).trim().slice(0, 120);
    }
    if (student.passedOutYear) {
      payload.passedOutYear = String(student.passedOutYear).trim().slice(0, 20);
    }
    await setDoc(doc(db, 'seating_students', docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveSeatingStudentsBatchToFirestore(
  students: FirestoreSeatingStudent[]
): Promise<void> {
  const user = auth.currentUser;
  if (!user || students.length === 0) return;

  const chunkSize = 400;
  for (let i = 0; i < students.length; i += chunkSize) {
    const chunk = students.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const student of chunk) {
      const docId = sanitizeFirestoreId(student.id, 'stud');
      const payload: Record<string, unknown> = {
        deptCode: String(student.deptCode).trim().toUpperCase().slice(0, 24),
        semester: Math.min(9, Math.max(1, Math.trunc(Number(student.semester) || 1))),
        rollNumber: String(student.rollNumber).trim().toUpperCase().slice(0, 50),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      if (student.studentName) {
        payload.studentName = String(student.studentName).trim().slice(0, 120);
      }
      if (student.passedOutYear) {
        payload.passedOutYear = String(student.passedOutYear).trim().slice(0, 20);
      }
      batch.set(doc(db, 'seating_students', docId), payload);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'seating_students');
    }
  }
}

export async function deleteSeatingStudentFromFirestore(studentId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const docId = sanitizeFirestoreId(studentId, 'stud');
  const path = `seating_students/${docId}`;
  try {
    await deleteDoc(doc(db, 'seating_students', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteSeatingStudentsBatchFromFirestore(studentIds: string[]): Promise<void> {
  const user = auth.currentUser;
  if (!user || studentIds.length === 0) return;

  const chunkSize = 400;
  for (let i = 0; i < studentIds.length; i += chunkSize) {
    const chunk = studentIds.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const sid of chunk) {
      const docId = sanitizeFirestoreId(sid, 'stud');
      batch.delete(doc(db, 'seating_students', docId));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'seating_students');
    }
  }
}

export async function saveSeatingAllocationToFirestore(
  allocation: FirestoreSeatingAllocation
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const path = 'seating_allocations/latest';
  try {
    const cleanedRooms = (allocation.rooms || []).map((r) => ({
      roomNo: String(r.roomNo || '').trim(),
      capacity: Number(r.capacity) || 0,
      branchSummary: String(r.branchSummary || '').trim(),
      invigilatorName: r.invigilatorName ? String(r.invigilatorName).trim().slice(0, 100) : '',
      seats: (r.seats || []).map((s) => ({
        seatNo: s.seatNo,
        rollNumber: String(s.rollNumber || ''),
        deptCode: s.deptCode ? String(s.deptCode) : '',
        semester: s.semester ? Number(s.semester) : 0,
        deptCodeB: s.deptCodeB ? String(s.deptCodeB) : '',
        semesterB: s.semesterB ? Number(s.semesterB) : 0,
      })),
    }));

    const safeMonthYear = String(allocation.examMonthYear || '').trim().slice(0, 60) || 'NOV/DEC 2026';
    const safeDate =
      String(allocation.examDate || '').trim().slice(0, 30) ||
      new Date().toLocaleDateString('en-GB').replace(/\//g, '.');

    await setDoc(doc(db, 'seating_allocations', 'latest'), {
      examMonthYear: safeMonthYear,
      examDate: safeDate,
      examSession: allocation.examSession === 'FN' ? 'FN' : 'AN',
      examType: String(allocation.examType || 'ANNA UNIVERSITY THEORY EXAMINATIONS').trim().slice(0, 100),
      examTime: String(allocation.examTime || '').trim().slice(0, 50),
      roomListInput: String(allocation.roomListInput || '').slice(0, 500),
      rooms: cleanedRooms.slice(0, 100),
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface SnapshotMeta {
  fromCache: boolean;
}

export function subscribeSeatingFirestore(handlers: {
  onDepartments: (depts: FirestoreSeatingDept[], meta: SnapshotMeta) => void;
  onStudents: (students: FirestoreSeatingStudent[], meta: SnapshotMeta) => void;
  onAllocation: (alloc: FirestoreSeatingAllocation | null, meta: SnapshotMeta) => void;
  onError?: (err: Error) => void;
}): () => void {
  if (!auth.currentUser) {
    return () => {};
  }

  const unsubDepts = onSnapshot(
    query(collection(db, 'seating_departments'), limit(200)),
    (snap) => {
      const list: FirestoreSeatingDept[] = [];
      snap.forEach((d) => {
        const data = d.data();
        if (data?.code && data?.name) {
          list.push({ id: d.id, code: String(data.code), name: String(data.name) });
        }
      });
      handlers.onDepartments(list, { fromCache: snap.metadata.fromCache });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'seating_departments');
      } catch (e) {
        handlers.onError?.(e as Error);
      }
    }
  );

  const unsubStudents = onSnapshot(
    query(collection(db, 'seating_students'), limit(2000)),
    (snap) => {
      const list: FirestoreSeatingStudent[] = [];
      snap.forEach((s) => {
        const data = s.data();
        if (data?.deptCode && data?.rollNumber) {
          list.push({
            id: s.id,
            deptCode: String(data.deptCode),
            semester: Number(data.semester),
            rollNumber: String(data.rollNumber),
            studentName: data.studentName ? String(data.studentName) : undefined,
            passedOutYear: data.passedOutYear ? String(data.passedOutYear) : undefined,
          });
        }
      });
      handlers.onStudents(list, { fromCache: snap.metadata.fromCache });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'seating_students');
      } catch (e) {
        handlers.onError?.(e as Error);
      }
    }
  );

  const unsubAlloc = onSnapshot(
    doc(db, 'seating_allocations', 'latest'),
    (snap) => {
      const meta = { fromCache: snap.metadata.fromCache };
      if (snap.exists()) {
        const data = snap.data();
        handlers.onAllocation(
          {
            examMonthYear: String(data.examMonthYear || 'NOV/DEC 2026'),
            examDate: String(data.examDate || ''),
            examSession: data.examSession === 'FN' ? 'FN' : 'AN',
            examType: String(data.examType || 'ANNA UNIVERSITY THEORY EXAMINATIONS'),
            examTime: String(data.examTime || ''),
            roomListInput: String(data.roomListInput || ''),
            rooms: Array.isArray(data.rooms) ? data.rooms : [],
          },
          meta
        );
      } else {
        handlers.onAllocation(null, meta);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, 'seating_allocations/latest');
      } catch (e) {
        handlers.onError?.(e as Error);
      }
    }
  );

  return () => {
    unsubDepts();
    unsubStudents();
    unsubAlloc();
  };
}

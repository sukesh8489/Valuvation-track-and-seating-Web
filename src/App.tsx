/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { INITIAL_VALUATION_DAYS } from './data/initialData';
import { INITIAL_CATALOG } from './data/initialCatalog';
import {
  CatalogState,
  DailyValuationDay,
  FacultyValuationRecord,
  UserProfile,
  ExaminerAttendance,
} from './types/valuation';
import { Navbar } from './components/Navbar';
import { DashboardStats } from './components/DashboardStats';
import { ValuationTable } from './components/ValuationTable';
import { ValuationTrendsChart } from './components/ValuationTrendsChart';
import { FacultyPersonalPortal } from './components/FacultyPersonalPortal';
import { AddValuationModal } from './components/AddValuationModal';
import { AttendanceModal } from './components/AttendanceModal';
import { LoginView } from './components/LoginView';
import { AdminPanel } from './components/AdminPanel';
import { AdminLoginModal } from './components/AdminLoginModal';
import { DateManagerModal } from './components/DateManagerModal';
import {
  fetchCatalog,
  fetchValuationDays,
  saveValuationDay,
  deleteValuationDay,
  saveValuationRecord,
  deleteValuationRecord,
  subscribeToRealtimeEvents,
} from './services/api';

const STORAGE_KEY_USER = 'valuatrack_user';
const STORAGE_KEY_DAYS = 'valuatrack_days';
const STORAGE_KEY_CATALOG = 'valuatrack_catalog';

export default function App() {
  // 1. User State (ID & Password authentication)
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_USER);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.email === '1120@jsec' || parsed?.email === '1120@admin') {
          return parsed;
        }
      }
    } catch {}
    return null;
  });

  // 2. Valuation Days State
  const [valuationDays, setValuationDays] = useState<DailyValuationDay[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DAYS);
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_VALUATION_DAYS;
  });

  // 3. Master Catalog State (Subjects, Staff, Departments)
  const [catalog, setCatalog] = useState<CatalogState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CATALOG);
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_CATALOG;
  });

  // 4. View and Date State
  const [currentDate, setCurrentDate] = useState<string>(() => valuationDays[0]?.date || new Date().toISOString().split('T')[0]);
  const [activeView, setActiveView] = useState<'dashboard' | 'faculty-portal' | 'admin-panel'>('dashboard');

  // 5. Modals State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [isAdminLoginModalOpen, setIsAdminLoginModalOpen] = useState(false);
  const [isDateModalOpen, setIsDateModalOpen] = useState(false);
  const [dateModalMode, setDateModalMode] = useState<'edit' | 'add'>('edit');
  const [editingRecord, setEditingRecord] = useState<FacultyValuationRecord | null>(null);
  const [modalDefaultCollege, setModalDefaultCollege] = useState('JEC');

  // Load from backend on start
  useEffect(() => {
    async function loadInitial() {
      const serverCatalog = await fetchCatalog();
      if (serverCatalog) setCatalog(serverCatalog);

      const serverDays = await fetchValuationDays();
      if (serverDays && serverDays.length > 0) setValuationDays(serverDays);
    }
    loadInitial();
  }, []);

  // Listen to Server-Sent Events (SSE) for Real-Time Synchronization across all clients
  useEffect(() => {
    const unsubscribe = subscribeToRealtimeEvents((event) => {
      if (event.type === 'CATALOG_UPDATED' || event.type === 'CATALOG_BULK_IMPORTED' || event.type === 'CATALOG_ITEM_DELETED') {
        fetchCatalog().then((c) => {
          if (c) setCatalog(c);
        });
      } else if (event.type === 'RECORD_UPDATED' || event.type === 'RECORD_DELETED' || event.type === 'DAY_UPDATED') {
        fetchValuationDays().then((d) => {
          if (d) setValuationDays(d);
        });
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Persist state changes
  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(currentUser));
      } else {
        localStorage.removeItem(STORAGE_KEY_USER);
      }
    } catch {}
  }, [currentUser]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DAYS, JSON.stringify(valuationDays));
    } catch {}
  }, [valuationDays]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CATALOG, JSON.stringify(catalog));
    } catch {}
  }, [catalog]);

  // Current selected valuation day data
  const currentDayData =
    valuationDays.find((d) => d.date === currentDate) || valuationDays[0];

  // Valuation Records Handlers
  const handleUpdateRecord = async (updated: FacultyValuationRecord) => {
    setValuationDays((prevDays) =>
      prevDays.map((day) => {
        if (day.date !== currentDate) return day;
        return {
          ...day,
          records: day.records.map((r) => (r.id === updated.id ? updated : r)),
        };
      })
    );
    await saveValuationRecord(currentDate, updated);
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (!window.confirm('Delete this faculty valuation entry?')) return;
    setValuationDays((prevDays) =>
      prevDays.map((day) => {
        if (day.date !== currentDate) return day;
        return {
          ...day,
          records: day.records.filter((r) => r.id !== recordId),
        };
      })
    );
    await deleteValuationRecord(currentDate, recordId);
  };

  const handleSaveNewOrEditRecord = async (record: FacultyValuationRecord) => {
    setValuationDays((prevDays) =>
      prevDays.map((day) => {
        if (day.date !== currentDate) return day;
        const exists = day.records.some((r) => r.id === record.id);
        const newRecords = exists
          ? day.records.map((r) => (r.id === record.id ? record : r))
          : [...day.records, record];
        return {
          ...day,
          records: newRecords,
        };
      })
    );
    await saveValuationRecord(currentDate, record);
  };

  const handleSaveAttendance = async (newAttendance: ExaminerAttendance[]) => {
    let updatedDay: DailyValuationDay | null = null;
    setValuationDays((prevDays) =>
      prevDays.map((day) => {
        if (day.date !== currentDate) return day;
        updatedDay = {
          ...day,
          attendance: newAttendance,
        };
        return updatedDay;
      })
    );
    if (updatedDay) await saveValuationDay(updatedDay);
  };

  const handleSaveNote = async (newNote: string) => {
    let updatedDay: DailyValuationDay | null = null;
    setValuationDays((prevDays) =>
      prevDays.map((day) => {
        if (day.date !== currentDate) return day;
        updatedDay = {
          ...day,
          academicNote: newNote,
        };
        return updatedDay;
      })
    );
    if (updatedDay) await saveValuationDay(updatedDay);
  };

  // Date Operations: Edit, Add, Delete
  const handleOpenAddDate = () => {
    setDateModalMode('add');
    setIsDateModalOpen(true);
  };

  const handleOpenEditDate = () => {
    setDateModalMode('edit');
    setIsDateModalOpen(true);
  };

  const handleSaveDay = async (updatedDay: DailyValuationDay) => {
    setValuationDays((prev) =>
      prev.map((d) => (d.date === currentDayData.date ? updatedDay : d))
    );
    setCurrentDate(updatedDay.date);
    await saveValuationDay(updatedDay);
  };

  const handleAddDay = async (newDay: DailyValuationDay) => {
    setValuationDays((prev) => [...prev, newDay]);
    setCurrentDate(newDay.date);
    await saveValuationDay(newDay);
  };

  const handleOpenAddModal = (defaultCollege = 'JEC') => {
    setEditingRecord(null);
    setModalDefaultCollege(defaultCollege);
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (record: FacultyValuationRecord) => {
    setEditingRecord(record);
    setModalDefaultCollege(record.collegeCode);
    setIsAddModalOpen(true);
  };

  const handleFacultyRequestMoreScripts = (subject: string, count: number) => {
    if (!currentUser) return;
    const newRecord: FacultyValuationRecord = {
      id: `req-${Date.now()}`,
      collegeCode: currentUser.collegeCode,
      sNo: currentDayData.records.length + 1,
      dept: currentUser.dept || 'ENGG',
      facultyName: currentUser.name,
      facultyEmail: currentUser.email,
      subjectCodes: [subject],
      paperIssued: count,
      paperCorrected: 0,
      timeIn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      timeOut: '4:30 PM',
      remarks: 'Additional requested bundle',
      status: 'In-Progress',
      date: currentDate,
    };
    handleSaveNewOrEditRecord(newRecord);
  };

  const handleAdminAuthSuccess = (adminUser: UserProfile) => {
    setCurrentUser(adminUser);
    setActiveView('admin-panel');
    setIsAdminLoginModalOpen(false);
  };

  // If not logged in, show ID & Password Login view
  if (!currentUser) {
    return (
      <>
        <LoginView
          onLogin={(user) => setCurrentUser(user)}
          onAdminClick={() => setIsAdminLoginModalOpen(true)}
        />
        <AdminLoginModal
          isOpen={isAdminLoginModalOpen}
          onClose={() => setIsAdminLoginModalOpen(false)}
          onSuccess={handleAdminAuthSuccess}
        />
      </>
    );
  }

  // Full Desktop & Responsive Web Experience
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Top Header Navbar with Excel-Style Highlighted Valuation Date Tabs */}
      <Navbar
        days={valuationDays}
        currentDate={currentDate}
        onSelectDate={setCurrentDate}
        onOpenAddDate={handleOpenAddDate}
        onOpenEditDate={handleOpenEditDate}
        currentUser={currentUser}
        onLogout={() => setCurrentUser(null)}
        activeView={activeView}
        onChangeView={setActiveView}
        currentDayData={currentDayData}
        onOpenAdminAuth={() => setIsAdminLoginModalOpen(true)}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-4">
        {activeView === 'dashboard' && (
          <>
            <DashboardStats
              dayData={currentDayData}
              onOpenAttendanceModal={() => setIsAttendanceModalOpen(true)}
            />

            {/* Recharts Line Chart */}
            <ValuationTrendsChart
              days={valuationDays}
              currentDate={currentDate}
              onSelectDate={setCurrentDate}
            />

            {/* Main Valuation Grid with Full Subject Names */}
            <ValuationTable
              dayData={currentDayData}
              currentUser={currentUser}
              catalog={catalog}
              onUpdateRecord={handleUpdateRecord}
              onDeleteRecord={handleDeleteRecord}
              onAddRecordClick={handleOpenAddModal}
              onEditRecordClick={handleOpenEditModal}
            />
          </>
        )}

        {activeView === 'faculty-portal' && (
          <FacultyPersonalPortal
            currentUser={currentUser}
            dayData={currentDayData}
            catalog={catalog}
            onUpdateRecord={handleUpdateRecord}
            onRequestMoreScripts={handleFacultyRequestMoreScripts}
          />
        )}

        {activeView === 'admin-panel' && (
          <AdminPanel
            currentUser={currentUser}
            catalog={catalog}
            onCatalogChange={setCatalog}
            onClose={() => setActiveView('dashboard')}
          />
        )}
      </main>

      {/* Date Manager Modal (Edit / Add / Delete Valuation Day) */}
      <DateManagerModal
        isOpen={isDateModalOpen}
        mode={dateModalMode}
        onClose={() => setIsDateModalOpen(false)}
        currentDay={currentDayData}
        onSaveDay={handleSaveDay}
        onAddDay={handleAddDay}
        onDeleteDay={async (d) => {
          const remainingDays = valuationDays.filter((day) => day.date !== d);
          setValuationDays(remainingDays);
          setCurrentDate(remainingDays[0]?.date || '');
          await deleteValuationDay(d);
        }}
        totalDaysCount={valuationDays.length}
      />

      {/* Add / Edit Faculty Record Modal */}
      <AddValuationModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={handleSaveNewOrEditRecord}
        editingRecord={editingRecord}
        defaultCollege={modalDefaultCollege}
        currentDate={currentDate}
        catalog={catalog}
      />

      {/* Attendance & Absentees Modal */}
      <AttendanceModal
        isOpen={isAttendanceModalOpen}
        onClose={() => setIsAttendanceModalOpen(false)}
        attendance={currentDayData.attendance}
        onSaveAttendance={handleSaveAttendance}
        academicNote={currentDayData.academicNote}
        onSaveNote={handleSaveNote}
      />

      {/* Admin Login Modal (ID & Password) */}
      <AdminLoginModal
        isOpen={isAdminLoginModalOpen}
        onClose={() => setIsAdminLoginModalOpen(false)}
        onSuccess={handleAdminAuthSuccess}
      />

      {/* Minimal Footer */}
      <footer className="bg-white border-t border-slate-200 mt-8 py-3 text-center text-[11px] text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between">
          <span>© Jaya Group • Central Valuation Cell</span>
          <span>JEC · JSEC · JCET · JIT</span>
        </div>
      </footer>
    </div>
  );
}

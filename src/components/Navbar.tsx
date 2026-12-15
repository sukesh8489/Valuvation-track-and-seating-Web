/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { DailyValuationDay, UserProfile } from '../types/valuation';
import { exportToExcel, exportRangeToExcel, exportToPdf, exportToWord } from '../utils/exportReports';
import { CollegeLogo } from './Logos/CollegeLogo';
import { NaacLogo } from './Logos/NaacLogo';
import { ExcelExportModal } from './ExcelExportModal';
import {
  Download,
  FileSpreadsheet,
  FileText,
  FileType,
  LogOut,
  ChevronDown,
  Pencil,
  Plus,
} from 'lucide-react';

interface NavbarProps {
  days: DailyValuationDay[];
  currentDate: string;
  onSelectDate: (date: string) => void;
  onOpenAddDate: () => void;
  onOpenEditDate: () => void;
  currentUser: UserProfile;
  onLogout: () => void;
  activeView: 'dashboard' | 'faculty-portal' | 'admin-panel';
  onChangeView: (view: 'dashboard' | 'faculty-portal' | 'admin-panel') => void;
  currentDayData: DailyValuationDay;
  onOpenAdminAuth: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  days,
  currentDate,
  onSelectDate,
  onOpenAddDate,
  onOpenEditDate,
  currentUser,
  onLogout,
  activeView,
  onChangeView,
  currentDayData,
  onOpenAdminAuth,
}) => {
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showExcelModal, setShowExcelModal] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (exportMenuRef.current && !exportMenuRef.current.contains(target)) {
        setShowExportMenu(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleExport = async (type: 'pdf' | 'excel' | 'word') => {
    setShowExportMenu(false);
    if (type === 'excel') {
      setShowExcelModal(true);
    }
    if (type === 'pdf') await exportToPdf(currentDayData);
    if (type === 'word') await exportToWord(currentDayData);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        {/* Primary Navigation Row */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-14 gap-4">
            {/* Brand Identity */}
            <div className="flex items-center gap-2.5 shrink-0">
              <CollegeLogo size={32} />
              <span className="text-xs font-bold tracking-tight text-slate-900 uppercase whitespace-nowrap">
                JAYA SAKTHI CENTRAL VALUATION
              </span>
              <NaacLogo size={28} variant="seal" />
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Export Dropdown */}
              <div className="relative" ref={exportMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setShowExportMenu((prev) => !prev);
                    setShowUserMenu(false);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded transition whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Report</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>

                {showExportMenu && (
                  <div className="absolute right-0 mt-1 w-44 bg-white rounded shadow-md border border-slate-200 py-1 z-50 text-xs">
                    <button
                      onClick={() => handleExport('excel')}
                      className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Excel Sheet (.xlsx)</span>
                    </button>
                    <button
                      onClick={() => handleExport('pdf')}
                      className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <FileText className="w-3.5 h-3.5 text-red-600" />
                      <span>PDF Document (.pdf)</span>
                    </button>
                    <button
                      onClick={() => handleExport('word')}
                      className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <FileType className="w-3.5 h-3.5 text-blue-600" />
                      <span>Word File (.doc)</span>
                    </button>
                  </div>
                )}
              </div>

              {/* User Profile */}
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu((prev) => !prev);
                    setShowExportMenu(false);
                  }}
                  className="flex items-center p-0.5 rounded hover:bg-slate-100 transition"
                >
                  <img
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-slate-200"
                  />
                </button>

                {showUserMenu && (
                  <div className="absolute right-0 mt-1 w-52 bg-white rounded shadow-md border border-slate-200 p-2.5 z-50 text-xs">
                    <div className="pb-1.5 mb-1.5 border-b border-slate-100">
                      <p className="font-semibold text-slate-900 truncate">{currentUser.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">{currentUser.email}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5 font-medium">
                        {currentUser.collegeCode} · {currentUser.dept || 'Valuation'}
                      </p>
                    </div>

                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        onChangeView(activeView === 'faculty-portal' ? 'dashboard' : 'faculty-portal');
                      }}
                      className="w-full px-2 py-1 text-left text-slate-700 hover:bg-slate-50 rounded flex items-center justify-between transition text-xs mb-1"
                    >
                      <span>{activeView === 'faculty-portal' ? 'Central Valuation Table' : 'My Valuation Bundles'}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {activeView === 'faculty-portal' ? 'Table' : 'Personal'}
                      </span>
                    </button>

                    {currentUser.isAdmin ? (
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          onChangeView(activeView === 'admin-panel' ? 'dashboard' : 'admin-panel');
                        }}
                        className="w-full px-2 py-1 text-left text-slate-700 hover:bg-slate-50 rounded flex items-center justify-between transition text-xs mb-1"
                      >
                        <span>{activeView === 'admin-panel' ? 'Valuation Table' : 'Admin Catalog'}</span>
                        <span className="text-[10px] text-slate-400 font-mono">Admin</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          onOpenAdminAuth();
                        }}
                        className="w-full px-2 py-1 text-left text-slate-700 hover:bg-slate-50 rounded flex items-center justify-between transition text-xs mb-1"
                      >
                        <span>Admin Catalog</span>
                        <span className="text-[10px] text-slate-400 font-mono">Login</span>
                      </button>
                    )}

                    <button
                      onClick={onLogout}
                      className="w-full px-2 py-1 text-left text-rose-600 hover:bg-rose-50 rounded flex items-center gap-1.5 transition text-xs"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Excel-Style Highlighted Valuation Date Sheet Bar */}
        <div className="bg-slate-100 border-t border-slate-200 px-4 sm:px-6 pt-2">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-2 text-xs">
            <div className="flex items-end gap-2 overflow-x-auto">
              <span className="text-slate-600 font-semibold text-xs pb-2 pr-1 whitespace-nowrap shrink-0">
                Valuation Date:
              </span>

              {/* Excel Worksheet Tabs */}
              <div className="flex items-end gap-1" role="tablist" aria-label="Valuation Dates">
                {[...days]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((day) => {
                    const isActive = day.date === currentDate;
                    return (
                      <button
                        key={day.date}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => onSelectDate(day.date)}
                        className={`relative px-3.5 py-1.5 text-xs font-mono tabular-nums rounded-t-md transition-colors whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'bg-white text-emerald-800 font-bold border-x border-t border-slate-300 border-b-[3px] border-b-emerald-600 shadow-2xs z-10'
                            : 'bg-slate-200/75 text-slate-600 hover:text-slate-900 hover:bg-white/80 font-medium border border-b-0 border-slate-300/70 mb-[1px]'
                        }`}
                      >
                        {day.tabLabel}
                      </button>
                    );
                  })}
              </div>

              {/* Divider + Actions: ONLY Edit Date and + New Date */}
              <div className="flex items-center gap-1.5 pb-1.5 pl-2 ml-1 border-l border-slate-300 shrink-0">
                <button
                  type="button"
                  onClick={onOpenEditDate}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 hover:text-slate-900 border border-slate-300 rounded shadow-2xs transition-colors whitespace-nowrap shrink-0"
                >
                  <Pencil className="w-3 h-3 text-slate-500" />
                  <span>Edit Date</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenAddDate}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded shadow-2xs transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Date</span>
                </button>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 pb-2 text-xs font-mono tabular-nums text-slate-600 shrink-0 whitespace-nowrap">
              <span className="text-slate-400 font-sans text-[11px]">Active:</span>
              <span className="font-semibold text-emerald-800">{currentDayData.dateFormatted}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Excel Export Modal */}
      <ExcelExportModal
        isOpen={showExcelModal}
        onClose={() => setShowExcelModal(false)}
        days={days}
        currentDate={currentDate}
        onExportCurrent={() => exportToExcel(currentDayData)}
        onExportRange={(from, to) => exportRangeToExcel(days, from, to)}
      />
    </>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { DailyValuationDay } from '../types/valuation';
import { X, Calendar, Edit2, Plus, Trash2, Check, AlertTriangle } from 'lucide-react';

interface DateManagerModalProps {
  isOpen: boolean;
  mode: 'edit' | 'add';
  onClose: () => void;
  currentDay: DailyValuationDay;
  existingDates?: string[];
  onSaveDay: (updatedDay: DailyValuationDay) => void;
  onAddDay: (newDay: DailyValuationDay) => void;
  onDeleteDay: (date: string) => void;
  totalDaysCount: number;
}

export const DateManagerModal: React.FC<DateManagerModalProps> = ({
  isOpen,
  mode,
  onClose,
  currentDay,
  existingDates = [],
  onSaveDay,
  onAddDay,
  onDeleteDay,
  totalDaysCount,
}) => {
  const [date, setDate] = useState(currentDay.date);
  const [tabLabel, setTabLabel] = useState(currentDay.tabLabel);
  const [dateFormatted, setDateFormatted] = useState(currentDay.dateFormatted);
  const [examTitle, setExamTitle] = useState(currentDay.examTitle);
  const [campOfficer, setCampOfficer] = useState(currentDay.campOfficer);
  const [director, setDirector] = useState(currentDay.director);
  const [academicNote, setAcademicNote] = useState(currentDay.academicNote);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [dateError, setDateError] = useState('');

  useEffect(() => {
    if (mode === 'edit') {
      setDate(currentDay.date);
      setTabLabel(currentDay.tabLabel);
      setDateFormatted(currentDay.dateFormatted);
      setExamTitle(currentDay.examTitle);
      setCampOfficer(currentDay.campOfficer);
      setDirector(currentDay.director);
      setAcademicNote(currentDay.academicNote);
      setConfirmDelete(false);
      setDateError('');
    } else {
      // Add mode defaults
      const nextDate = new Date();
      const dateStr = nextDate.toISOString().split('T')[0];
      const parts = dateStr.split('-');
      const d = parts[2];
      const m = parts[1];
      const y = parts[0];
      setDate(dateStr);
      setTabLabel(`${d}.${parseInt(m, 10)}.${y.slice(2)}`);
      setDateFormatted(`${d}.${m}.${y}`);
      setExamTitle('CENTRAL VALUATION - FACULTY EVALUATION DETAILS');
      setCampOfficer('CAMP OFFICER CENTRAL VALUATION');
      setDirector('DIRECTOR (ACAD)');
      setAcademicNote('Allocated staff according to their academic schedule.');
      setConfirmDelete(false);
      setDateError('');
    }
  }, [isOpen, mode, currentDay]);

  if (!isOpen) return null;

  const handleDateChange = (newDateStr: string) => {
    setDate(newDateStr);
    setDateError('');
    const parts = newDateStr.split('-');
    if (parts.length === 3) {
      const y = parts[0];
      const m = parts[1];
      const d = parts[2];
      setDateFormatted(`${d}.${m}.${y}`);
      setTabLabel(`${d}.${parseInt(m, 10)}.${y.slice(2)}`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedDate = date.trim();
    if (!trimmedDate) return;

    if (mode === 'add' && existingDates.includes(trimmedDate)) {
      setDateError('This valuation date already exists. Please choose another date.');
      return;
    }
    if (mode === 'edit' && trimmedDate !== currentDay.date && existingDates.includes(trimmedDate)) {
      setDateError('Another valuation sheet already uses this date.');
      return;
    }

    if (mode === 'edit') {
      onSaveDay({
        ...currentDay,
        date: trimmedDate,
        tabLabel: tabLabel.trim() || trimmedDate,
        dateFormatted: dateFormatted.trim() || trimmedDate,
        examTitle: examTitle.trim(),
        campOfficer: campOfficer.trim(),
        director: director.trim(),
        academicNote: academicNote.trim(),
      });
    } else {
      const currentDayCorrected = currentDay.records.reduce(
        (acc, r) => acc + (Number(r.paperCorrected) || 0),
        0
      );
      const newDay: DailyValuationDay = {
        date: trimmedDate,
        tabLabel: tabLabel.trim() || trimmedDate,
        dateFormatted: dateFormatted.trim() || trimmedDate,
        examTitle: examTitle.trim() || 'CENTRAL VALUATION',
        category: 'CENTRAL VALUATION',
        campOfficer: campOfficer.trim() || 'CAMP OFFICER',
        director: director.trim() || 'DIRECTOR (ACAD)',
        academicNote: academicNote.trim() || 'Allocated per academic schedule.',
        previousCumulativeTotal: (Number(currentDay.previousCumulativeTotal) || 0) + currentDayCorrected,
        attendance: [
          { collegeCode: 'JEC', totalAssigned: 12, present: 12, absent: 0, remarks: '' },
          { collegeCode: 'JSEC', totalAssigned: 6, present: 6, absent: 0, remarks: '' },
          { collegeCode: 'JCET', totalAssigned: 2, present: 2, absent: 0, remarks: '' },
          { collegeCode: 'JIT', totalAssigned: 2, present: 2, absent: 0, remarks: '' },
        ],
        records: [],
      };
      onAddDay(newDay);
    }
    onClose();
  };

  const handleDelete = () => {
    if (totalDaysCount <= 1) return;
    onDeleteDay(currentDay.date);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded max-w-sm w-full p-4 shadow-lg border border-slate-200 text-xs space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-slate-800" />
            <span className="font-bold uppercase tracking-wider text-slate-900">
              {mode === 'edit' ? 'Edit Valuation Date' : 'Add Valuation Date'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
              Valuation Date
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full px-2 py-1 text-xs border border-slate-300 rounded font-mono bg-white"
            />
            {dateError && (
              <p className="mt-1 text-[11px] font-medium text-rose-600">{dateError}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                Tab Label
              </label>
              <input
                type="text"
                required
                value={tabLabel}
                onChange={(e) => setTabLabel(e.target.value)}
                placeholder="e.g. 20.8.26"
                className="w-full px-2 py-1 text-xs border border-slate-300 rounded font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                Formatted Date
              </label>
              <input
                type="text"
                required
                value={dateFormatted}
                onChange={(e) => setDateFormatted(e.target.value)}
                placeholder="e.g. 20.08.2026"
                className="w-full px-2 py-1 text-xs border border-slate-300 rounded font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
              Examination Title
            </label>
            <input
              type="text"
              required
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              className="w-full px-2 py-1 text-xs border border-slate-300 rounded uppercase font-medium"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
              Academic Schedule Note
            </label>
            <input
              type="text"
              value={academicNote}
              onChange={(e) => setAcademicNote(e.target.value)}
              placeholder="e.g. Allocated staff according to their academic schedule"
              className="w-full px-2 py-1 text-xs border border-slate-300 rounded"
            />
          </div>

          <div className="pt-2 flex items-center justify-between border-t border-slate-100">
            {mode === 'edit' && (
              totalDaysCount > 1 ? (
                confirmDelete ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-[11px] font-bold"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-1.5 py-1 text-slate-500 hover:bg-slate-100 rounded text-[11px]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="flex items-center gap-1 text-rose-600 hover:text-rose-800 text-[11px] font-semibold p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Date</span>
                  </button>
                )
              ) : (
                <span className="text-[10px] text-slate-400">
                  At least 1 date required
                </span>
              )
            )}

            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded"
              >
                {mode === 'edit' ? 'Save Changes' : 'Create Date'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

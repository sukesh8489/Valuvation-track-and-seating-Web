/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { DailyValuationDay } from '../types/valuation';
import { FileSpreadsheet, Calendar, X, Download, AlertCircle } from 'lucide-react';

interface ExcelExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  days: DailyValuationDay[];
  currentDate: string;
  onExportCurrent: () => void;
  onExportRange: (fromDate: string, toDate: string) => void;
}

export const ExcelExportModal: React.FC<ExcelExportModalProps> = ({
  isOpen,
  onClose,
  days,
  currentDate,
  onExportCurrent,
  onExportRange,
}) => {
  const sortedDays = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const [exportMode, setExportMode] = useState<'current' | 'range'>('current');
  const [fromDate, setFromDate] = useState(sortedDays[0]?.date || currentDate);
  const [toDate, setToDate] = useState(sortedDays[sortedDays.length - 1]?.date || currentDate);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
      setFromDate(sorted[0]?.date || currentDate);
      setToDate(sorted[sorted.length - 1]?.date || currentDate);
      setValidationError(null);
    }
  }, [isOpen, days, currentDate]);

  if (!isOpen) return null;

  const handleExportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (exportMode === 'current') {
      onExportCurrent();
      onClose();
      return;
    }

    if (!fromDate || !toDate) {
      setValidationError('Please select both From Date and To Date.');
      return;
    }
    if (fromDate > toDate) {
      setValidationError('From Date must be on or before To Date.');
      return;
    }
    const matchingDays = days.filter((d) => d.date >= fromDate && d.date <= toDate);
    if (matchingDays.length === 0) {
      setValidationError('No valuation sheets found within the selected date range.');
      return;
    }

    onExportRange(fromDate, toDate);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-2xs p-4 font-['Plus_Jakarta_Sans',sans-serif]">
      <div className="w-full max-w-md bg-white rounded-lg border border-slate-200 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">Export Excel Report (.xlsx)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleExportSubmit} className="p-5 space-y-4 text-xs">
          <div className="space-y-2">
            <label className="block font-semibold text-slate-700">Select Export Option:</label>
            <div className="space-y-2">
              <label className="flex items-center gap-2.5 p-3 rounded border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="radio"
                  name="exportMode"
                  value="current"
                  checked={exportMode === 'current'}
                  onChange={() => setExportMode('current')}
                  className="text-emerald-600 focus:ring-emerald-500"
                />
                <div>
                  <span className="font-semibold text-slate-900 block">Current Valuation Date Only</span>
                  <span className="text-[11px] text-slate-500">
                    Export active date sheet ({days.find(d => d.date === currentDate)?.dateFormatted || currentDate})
                  </span>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="radio"
                  name="exportMode"
                  value="range"
                  checked={exportMode === 'range'}
                  onChange={() => setExportMode('range')}
                  className="text-emerald-600 focus:ring-emerald-500"
                />
                <div>
                  <span className="font-semibold text-slate-900 block">Custom Date Range (Multi-Sheet Workbook)</span>
                  <span className="text-[11px] text-slate-500">
                    Select calendar dates from 'From' to 'To' to export into a single Excel file with separate tabs per date.
                  </span>
                </div>
              </label>
            </div>
          </div>

          {exportMode === 'range' && (
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded border border-slate-200">
              <div>
                <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  <span>From Date</span>
                </label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setValidationError(null);
                  }}
                  className="w-full p-2 border border-slate-300 rounded bg-white text-xs font-mono focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  <span>To Date</span>
                </label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setValidationError(null);
                  }}
                  className="w-full p-2 border border-slate-300 rounded bg-white text-xs font-mono focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
            </div>
          )}

          {validationError && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded flex items-center gap-2 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded shadow-2xs transition"
            >
              <Download className="w-4 h-4" />
              <span>Download Excel</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

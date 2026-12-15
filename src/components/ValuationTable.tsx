/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { COLLEGES } from '../data/initialData';
import { CatalogState, DailyValuationDay, FacultyValuationRecord, UserProfile } from '../types/valuation';
import {
  calculateCollegeSubtotal,
  calculateDayOverallSummary,
  filterValuationRecords,
} from '../utils/valuationCalculations';
import { getSubjectFullName } from '../utils/subjectLookup';
import {
  Search,
  Plus,
  Check,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
} from 'lucide-react';

interface ValuationTableProps {
  dayData: DailyValuationDay;
  currentUser: UserProfile;
  catalog?: CatalogState;
  onUpdateRecord: (updated: FacultyValuationRecord) => void;
  onDeleteRecord: (recordId: string) => void;
  onAddRecordClick: (defaultCollege?: string) => void;
  onEditRecordClick: (record: FacultyValuationRecord) => void;
}

export const ValuationTable: React.FC<ValuationTableProps> = ({
  dayData,
  catalog,
  onUpdateRecord,
  onDeleteRecord,
  onAddRecordClick,
  onEditRecordClick,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCollege, setSelectedCollege] = useState('ALL');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [collapsedColleges, setCollapsedColleges] = useState<Record<string, boolean>>({});

  const summary = calculateDayOverallSummary(
    dayData.records,
    dayData.attendance,
    dayData.previousCumulativeTotal
  );

  const allDepts = Array.from(
    new Set(dayData.records.map((r) => r.dept).filter((d) => d && d !== 'ALL'))
  ).sort();

  const toggleCollegeCollapse = (code: string) => {
    setCollapsedColleges((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  const handleQuickAddCorrected = (record: FacultyValuationRecord, delta: number) => {
    const newCorrected = Math.min(record.paperIssued, Math.max(0, record.paperCorrected + delta));
    const newStatus =
      record.paperIssued > 0 && newCorrected >= record.paperIssued
        ? 'Completed'
        : newCorrected > 0
        ? 'In-Progress'
        : 'Pending';

    onUpdateRecord({
      ...record,
      paperCorrected: newCorrected,
      status: newStatus,
      updatedAt: new Date().toLocaleTimeString(),
    });
  };

  const handleMarkAllComplete = (record: FacultyValuationRecord) => {
    onUpdateRecord({
      ...record,
      paperCorrected: record.paperIssued,
      status: record.paperIssued > 0 ? 'Completed' : 'Pending',
      updatedAt: new Date().toLocaleTimeString(),
    });
  };

  return (
    <div className="space-y-3">
      {/* Minimal Toolbar */}
      <div className="bg-white p-2.5 rounded border border-slate-200 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search faculty name, full subject name, code, or department..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 focus:bg-white border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center bg-slate-100 p-0.5 rounded text-xs">
            <button
              type="button"
              onClick={() => setSelectedCollege('ALL')}
              className={`px-2 py-0.5 rounded transition text-xs ${
                selectedCollege === 'ALL'
                  ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            {COLLEGES.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => setSelectedCollege(c.code)}
                className={`px-2 py-0.5 rounded transition text-xs ${
                  selectedCollege === c.code
                    ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {c.code}
              </button>
            ))}
          </div>

          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="py-1 px-2 text-xs text-slate-700 bg-white border border-slate-200 rounded cursor-pointer"
          >
            <option value="ALL">All Depts</option>
            {allDepts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onAddRecordClick(selectedCollege !== 'ALL' ? selectedCollege : 'JEC')}
            className="flex items-center gap-1 py-1.5 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded text-xs font-semibold transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Valuation</span>
          </button>
        </div>
      </div>

      {/* College Tables */}
      {COLLEGES.filter((col) => selectedCollege === 'ALL' || selectedCollege === col.code).map(
        (college) => {
          const collegeRecords = dayData.records.filter((r) => r.collegeCode === college.code);
          const filteredRecords = filterValuationRecords(
            collegeRecords,
            searchTerm,
            college.code,
            selectedDept,
            catalog
          );
          const subtotal = calculateCollegeSubtotal(dayData.records, college.code);
          const isCollapsed = !!collapsedColleges[college.code];

          return (
            <div
              key={college.code}
              className="bg-white rounded border border-slate-200 overflow-hidden"
            >
              {/* College Header */}
              <div
                onClick={() => toggleCollegeCollapse(college.code)}
                className="px-3.5 py-2.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between cursor-pointer select-none hover:bg-slate-100/50 transition text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 text-xs tracking-wide">
                    {college.fullName} ({college.code})
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="text-slate-600 font-medium tabular-nums">
                    {subtotal.totalCorrected} / {subtotal.totalIssued} Scripts ({subtotal.completionRate}%)
                  </span>
                </div>

                <div className="flex items-center gap-2 text-slate-400">
                  <span className="tabular-nums font-medium text-[11px]">
                    {subtotal.facultyCount} staff
                  </span>
                  {isCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                </div>
              </div>

              {!isCollapsed && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white text-slate-400 border-b border-slate-100 text-[10px] uppercase font-semibold">
                      <tr>
                        <th className="py-2.5 px-3 w-8 text-center">#</th>
                        <th className="py-2.5 px-3 w-16">Dept</th>
                        <th className="py-2.5 px-3 w-40">Faculty Name</th>
                        <th className="py-2.5 px-3 w-36">Subject Code</th>
                        <th className="py-2.5 px-3">Subject Name</th>
                        <th className="py-2.5 px-3 text-right w-16">Issued</th>
                        <th className="py-2.5 px-3 text-right w-24">Corrected</th>
                        <th className="py-2.5 px-3 text-center w-16">Rate</th>
                        <th className="py-2.5 px-3 text-center w-16">In</th>
                        <th className="py-2.5 px-3 text-center w-16">Out</th>
                        <th className="py-2.5 px-3 w-32">Remarks</th>
                        <th className="py-2.5 px-3 text-center w-16">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRecords.length === 0 ? (
                        <tr>
                          <td colSpan={12} className="py-5 text-center text-slate-400 italic text-[11px]">
                            No valuation entries for {college.code}.
                          </td>
                        </tr>
                      ) : (
                        filteredRecords.map((r, idx) => {
                          const isDone = r.paperIssued > 0 && r.paperCorrected >= r.paperIssued;
                          const progressPercent =
                            r.paperIssued > 0
                              ? Math.min(100, Math.round((r.paperCorrected / r.paperIssued) * 100))
                              : 0;
                          const isNIL = r.facultyName === 'NIL';

                          return (
                            <tr key={r.id} className="hover:bg-slate-50/50">
                              <td className="py-2 px-3 text-center text-slate-400 tabular-nums">
                                {r.sNo || idx + 1}
                              </td>
                              <td className="py-2 px-3 font-semibold text-slate-800">
                                {r.dept}
                              </td>
                              <td className="py-2 px-3 font-medium text-slate-900">
                                <div>{r.facultyName}</div>
                                {r.facultyEmail && (
                                  <div className="text-[10px] text-slate-400 font-normal">
                                    {r.facultyEmail}
                                  </div>
                                )}
                              </td>
                              {/* Subject Code Column */}
                              <td className="py-2 px-3 align-top">
                                <div className="space-y-1.5">
                                  {r.subjectCodes.length > 0 ? (
                                    r.subjectCodes.map((code, cIdx) => (
                                      <div key={cIdx} className="min-h-[22px] flex items-center">
                                        <span className="font-mono font-bold text-slate-900 text-xs bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 inline-block whitespace-nowrap">
                                          {code}
                                        </span>
                                      </div>
                                    ))
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </div>
                              </td>
                              {/* Full Subject Name Column */}
                              <td className="py-2 px-3 align-top">
                                <div className="space-y-1.5">
                                  {r.subjectCodes.length > 0 ? (
                                    r.subjectCodes.map((code, cIdx) => {
                                      const fullName = getSubjectFullName(code, catalog);
                                      return (
                                        <div
                                          key={cIdx}
                                          className="min-h-[22px] flex items-center text-[11px] text-slate-700 font-medium leading-tight"
                                        >
                                          {fullName && fullName !== code ? fullName : '—'}
                                        </div>
                                      );
                                    })
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2 px-3 text-right text-slate-600 tabular-nums font-mono">
                                {r.paperIssued}
                              </td>
                              <td className="py-2 px-3 text-right">
                                <div className="inline-flex items-center gap-1 justify-end">
                                  <span className={`font-semibold tabular-nums font-mono ${isDone ? 'text-emerald-700' : 'text-slate-900'}`}>
                                    {r.paperCorrected}
                                  </span>
                                  {!isNIL && r.paperCorrected < r.paperIssued && (
                                    <div className="inline-flex items-center gap-0.5">
                                      <button
                                        type="button"
                                        title="+5 Papers"
                                        onClick={() => handleQuickAddCorrected(r, 5)}
                                        className="px-1 text-[10px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded"
                                      >
                                        +5
                                      </button>
                                      <button
                                        type="button"
                                        title="Mark complete"
                                        onClick={() => handleMarkAllComplete(r)}
                                        className="p-0.5 bg-emerald-700 text-white rounded hover:bg-emerald-800"
                                      >
                                        <Check className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="py-2 px-3 text-center tabular-nums text-[11px] text-slate-600 font-mono">
                                {progressPercent}%
                              </td>
                              <td className="py-2 px-3 text-center text-slate-500 text-[11px] tabular-nums font-mono">
                                {r.timeIn || '—'}
                              </td>
                              <td className="py-2 px-3 text-center text-slate-500 text-[11px] tabular-nums font-mono">
                                {r.timeOut || '—'}
                              </td>
                              <td className="py-2 px-3 text-slate-500 text-[11px]">
                                {r.remarks || (isDone ? 'Done' : 'Evaluating')}
                              </td>
                              <td className="py-2 px-3 text-center">
                                {!isNIL ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      title="Edit valuation entry"
                                      onClick={() => onEditRecordClick(r)}
                                      className="p-1 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded transition"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      title="Delete valuation entry"
                                      onClick={() => onDeleteRecord(r.id)}
                                      className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}

                      {/* Subtotal */}
                      <tr className="bg-slate-50/60 font-semibold border-t border-slate-200 text-slate-900 text-xs">
                        <td colSpan={5} className="py-2.5 px-3 text-right uppercase text-[10px] text-slate-500">
                          {college.code} Total:
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-mono">
                          {subtotal.totalIssued}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-mono font-bold">
                          {subtotal.totalCorrected}
                        </td>
                        <td className="py-2.5 px-3 text-center tabular-nums text-slate-600 font-mono">
                          {subtotal.completionRate}%
                        </td>
                        <td colSpan={4} className="py-2.5 px-3 text-right text-slate-400 font-normal text-[11px]">
                          {subtotal.facultyCount} staff examiners
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        }
      )}

      {/* Minimal Grand Summary */}
      <div className="bg-white rounded border border-slate-200 p-3.5 space-y-3">
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="p-2.5 bg-slate-50 rounded border border-slate-100">
            <span className="text-[10px] text-slate-400 block uppercase font-medium">Today's Evaluated</span>
            <div className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">
              {summary.totalCorrectedToday} <span className="text-xs font-normal text-slate-400">/ {summary.totalIssuedToday} scripts</span>
            </div>
          </div>

          <div className="p-2.5 bg-slate-50 rounded border border-slate-100">
            <span className="text-[10px] text-slate-400 block uppercase font-medium">Prior Cumulative</span>
            <div className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">
              {summary.previousCumulative} scripts
            </div>
          </div>

          <div className="p-2.5 bg-slate-50 rounded border border-slate-100">
            <span className="text-[10px] text-slate-400 block uppercase font-medium">Total Cumulative</span>
            <div className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">
              {summary.totalCumulative} scripts
            </div>
          </div>
        </div>

        {/* Minimal Sign-off */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>{dayData.campOfficer || 'CAMP OFFICER CENTRAL VALUATION'}</span>
          <span>{dayData.director || 'DIRECTOR (ACAD)'}</span>
        </div>
      </div>
    </div>
  );
};

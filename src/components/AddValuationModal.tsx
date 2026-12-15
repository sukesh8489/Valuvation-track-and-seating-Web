/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { COLLEGES } from '../data/initialData';
import { CatalogState, FacultyValuationRecord, ValuationStatus } from '../types/valuation';
import { X, Plus, Sparkles, Building2, BookOpen, User, Check } from 'lucide-react';

interface AddValuationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: FacultyValuationRecord) => void;
  editingRecord?: FacultyValuationRecord | null;
  defaultCollege?: string;
  currentDate: string;
  catalog?: CatalogState;
}

export const AddValuationModal: React.FC<AddValuationModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingRecord,
  defaultCollege = 'JEC',
  currentDate,
  catalog,
}) => {
  const [collegeCode, setCollegeCode] = useState(defaultCollege);
  const [dept, setDept] = useState('CSE');
  const [facultyName, setFacultyName] = useState('');
  const [facultyEmail, setFacultyEmail] = useState('');
  const [subjectCodesInput, setSubjectCodesInput] = useState('');
  const [paperIssued, setPaperIssued] = useState(50);
  const [paperCorrected, setPaperCorrected] = useState(0);
  const [timeIn, setTimeIn] = useState('09:00 AM');
  const [timeOut, setTimeOut] = useState('03:30 PM');
  const [remarks, setRemarks] = useState('');
  const [status, setStatus] = useState<ValuationStatus>('In-Progress');

  // Filter catalog based on chosen college
  const collegeDepts = catalog
    ? catalog.departments.filter((d) => d.collegeCode === collegeCode)
    : [];

  const collegeStaff = catalog
    ? catalog.staff.filter((s) => s.collegeCode === collegeCode && (!dept || s.dept === dept))
    : [];

  const collegeSubjects = catalog
    ? catalog.subjects.filter((s) => s.collegeCode === collegeCode && (!dept || s.dept === dept))
    : [];

  useEffect(() => {
    if (!isOpen) return;
    if (editingRecord) {
      setCollegeCode(editingRecord.collegeCode);
      setDept(editingRecord.dept);
      setFacultyName(editingRecord.facultyName);
      setFacultyEmail(editingRecord.facultyEmail || '');
      setSubjectCodesInput(editingRecord.subjectCodes.join(', '));
      setPaperIssued(editingRecord.paperIssued);
      setPaperCorrected(editingRecord.paperCorrected);
      setTimeIn(editingRecord.timeIn || '09:00 AM');
      setTimeOut(editingRecord.timeOut || '03:30 PM');
      setRemarks(editingRecord.remarks || '');
      setStatus(editingRecord.status || 'In-Progress');
    } else {
      const initialDepts = catalog
        ? catalog.departments.filter((d) => d.collegeCode === defaultCollege)
        : [];
      setCollegeCode(defaultCollege);
      setDept(initialDepts[0]?.code || 'CSE');
      setFacultyName('');
      setFacultyEmail('');
      setSubjectCodesInput('');
      setPaperIssued(50);
      setPaperCorrected(0);
      setTimeIn('09:00 AM');
      setTimeOut('03:30 PM');
      setRemarks('');
      setStatus('In-Progress');
    }
  }, [editingRecord, defaultCollege, isOpen, catalog]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!facultyName.trim() || !dept.trim()) return;

    const subjectCodes = subjectCodesInput
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    if (subjectCodes.length === 0) {
      subjectCodes.push('GENERAL-EVAL');
    }

    const issued = Math.max(0, Number(paperIssued) || 0);
    const corrected = Math.min(issued, Math.max(0, Number(paperCorrected) || 0));

    const calculatedStatus: ValuationStatus =
      issued > 0 && corrected >= issued
        ? 'Completed'
        : corrected > 0
        ? 'In-Progress'
        : 'Pending';

    const record: FacultyValuationRecord = {
      id: editingRecord?.id || `rec-${Date.now()}`,
      collegeCode,
      sNo: editingRecord?.sNo || 1,
      dept: dept.toUpperCase().trim(),
      facultyName: facultyName.trim(),
      facultyEmail: facultyEmail.trim() || undefined,
      subjectCodes,
      paperIssued: issued,
      paperCorrected: corrected,
      timeIn: timeIn.trim(),
      timeOut: timeOut.trim(),
      remarks: remarks.trim(),
      status: calculatedStatus,
      date: currentDate,
      updatedAt: new Date().toLocaleTimeString(),
    };

    onSave(record);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl animate-in zoom-in-95 my-8">
        {/* Clean Header */}
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded border border-slate-200 bg-white flex items-center justify-center text-slate-700">
              <Building2 className="w-4 h-4 text-blue-700" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {editingRecord ? 'Edit Faculty Valuation Entry' : 'Add Faculty Valuation Entry'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Central Valuation Camp • {currentDate}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                College Campus *
              </label>
              <select
                value={collegeCode}
                onChange={(e) => {
                  const nextCollege = e.target.value;
                  setCollegeCode(nextCollege);
                  const nextDepts = catalog
                    ? catalog.departments.filter((d) => d.collegeCode === nextCollege)
                    : [];
                  if (nextDepts.length > 0 && !nextDepts.some((d) => d.code === dept)) {
                    setDept(nextDepts[0].code);
                  }
                }}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500/20"
              >
                {COLLEGES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} - {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department *
              </label>
              {collegeDepts.length > 0 ? (
                <select
                  value={dept}
                  onChange={(e) => setDept(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white uppercase focus:ring-2 focus:ring-blue-500/20"
                >
                  {collegeDepts.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.code} - {d.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  placeholder="e.g. AERO, ECE, MCA, AIDS"
                  value={dept}
                  onChange={(e) => setDept(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg uppercase focus:ring-2 focus:ring-blue-500/20"
                />
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                Faculty / Examiner Name *
              </label>
              {collegeStaff.length > 0 && (
                <span className="text-[10px] text-blue-600 font-medium">
                  {collegeStaff.length} registered staff available
                </span>
              )}
            </div>
            <input
              type="text"
              required
              list="catalog-staff-list"
              placeholder="e.g. Dr. GIRIDHARAN or Mrs. D.C. SUBHASHINI"
              value={facultyName}
              onChange={(e) => {
                const val = e.target.value;
                setFacultyName(val);
                const matched = collegeStaff.find((s) => s.name.toLowerCase() === val.toLowerCase());
                if (matched && matched.email) {
                  setFacultyEmail(matched.email);
                }
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20"
            />
            <datalist id="catalog-staff-list">
              {collegeStaff.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.dept} • {s.designation || 'Faculty'}
                </option>
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Faculty Institutional Email (Optional)
            </label>
            <input
              type="email"
              placeholder="faculty@jaya.edu.in"
              value={facultyEmail}
              onChange={(e) => setFacultyEmail(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                Subject Code(s) (Comma separated for multiple subjects) *
              </label>
              {collegeSubjects.length > 0 && (
                <span className="text-[10px] text-blue-600 font-medium">
                  Click below to quick-add
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type="text"
                required
                list="catalog-subjects-list"
                placeholder="e.g. EE3001-UCE, EE3503-CS, CS301-DE"
                value={subjectCodesInput}
                onChange={(e) => setSubjectCodesInput(e.target.value)}
                className="w-full pl-8 pr-3 py-2 text-xs font-mono border border-slate-300 rounded-lg uppercase focus:ring-2 focus:ring-blue-500/20"
              />
              <BookOpen className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            </div>

            <datalist id="catalog-subjects-list">
              {collegeSubjects.map((sub) => (
                <option key={sub.id} value={sub.code}>
                  {sub.code} — {sub.name}
                </option>
              ))}
            </datalist>

            {/* Quick Chips with full subject names */}
            {collegeSubjects.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5 max-h-24 overflow-y-auto">
                {collegeSubjects.slice(0, 8).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      if (!subjectCodesInput) {
                        setSubjectCodesInput(sub.code);
                      } else if (!subjectCodesInput.includes(sub.code)) {
                        setSubjectCodesInput(`${subjectCodesInput}, ${sub.code}`);
                      }
                    }}
                    className="text-[10px] px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition text-left"
                    title={sub.name}
                  >
                    <span className="font-mono font-bold">{sub.code}</span>
                    <span className="text-slate-500 ml-1">— {sub.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Paper Issued Count *
              </label>
              <input
                type="number"
                min="0"
                max="500"
                required
                value={paperIssued}
                onChange={(e) => {
                  const nextIssued = Math.max(0, parseInt(e.target.value, 10) || 0);
                  setPaperIssued(nextIssued);
                  if (paperCorrected > nextIssued) {
                    setPaperCorrected(nextIssued);
                  }
                }}
                className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Paper Corrected Count *
              </label>
              <input
                type="number"
                min="0"
                max={paperIssued}
                required
                value={paperCorrected}
                onChange={(e) =>
                  setPaperCorrected(Math.min(paperIssued, Math.max(0, parseInt(e.target.value, 10) || 0)))
                }
                className="w-full px-3 py-2 text-xs font-bold text-blue-700 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Time In
              </label>
              <input
                type="text"
                placeholder="e.g. 9:05 AM"
                value={timeIn}
                onChange={(e) => setTimeIn(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Time Out
              </label>
              <input
                type="text"
                placeholder="e.g. 3:15 PM"
                value={timeOut}
                onChange={(e) => setTimeOut(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Remarks
            </label>
            <input
              type="text"
              placeholder="e.g. Key verified, Moderation complete, 10 scripts pending"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              {editingRecord ? 'Save Changes' : 'Add to Valuation Sheet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

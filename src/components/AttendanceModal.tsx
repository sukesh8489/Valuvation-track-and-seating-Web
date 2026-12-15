/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ExaminerAttendance } from '../types/valuation';
import { X, Users } from 'lucide-react';

interface AttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  attendance: ExaminerAttendance[];
  academicNote: string;
  onSave: (updatedAttendance: ExaminerAttendance[], updatedNote: string) => void;
}

export const AttendanceModal: React.FC<AttendanceModalProps> = ({
  isOpen,
  onClose,
  attendance,
  academicNote,
  onSave,
}) => {
  const [data, setData] = useState<ExaminerAttendance[]>(attendance);
  const [note, setNote] = useState(academicNote);

  useEffect(() => {
    if (isOpen) {
      setData(attendance.map((a) => ({ ...a })));
      setNote(academicNote || '');
    }
  }, [isOpen, attendance, academicNote]);

  if (!isOpen) return null;

  const handleChange = (
    index: number,
    field: keyof ExaminerAttendance,
    value: string | number
  ) => {
    setData((prev) => {
      const copy = [...prev];
      const current = { ...copy[index], [field]: value };

      if (field === 'totalAssigned' || field === 'present') {
        const total = Math.max(0, Number(field === 'totalAssigned' ? value : current.totalAssigned) || 0);
        const pres = Math.min(total, Math.max(0, Number(field === 'present' ? value : current.present) || 0));
        current.totalAssigned = total;
        current.present = pres;
        current.absent = Math.max(0, total - pres);
      }

      copy[index] = current;
      return copy;
    });
  };

  const handleSave = () => {
    onSave(data, note);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl animate-in zoom-in-95">
        {/* Clean Header */}
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded border border-slate-200 bg-white flex items-center justify-center text-slate-700">
              <Users className="w-4 h-4 text-blue-700" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Examiners Attendance & Absentees Tracking
              </h3>
              <p className="text-[11px] text-slate-500">
                Central Valuation Camp Daily Roll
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

        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-500">
            Maintain daily college-wise examiner presence and absentee tracking for official camp audit.
          </p>

          <div className="space-y-3">
            {data.map((att, idx) => (
              <div
                key={att.collegeCode}
                className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900">
                    College: {att.collegeCode}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Absent:{' '}
                    <strong className={att.absent > 0 ? 'text-amber-600' : 'text-slate-700'}>
                      {att.absent}
                    </strong>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 font-semibold mb-0.5">
                      Total Assigned
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={att.totalAssigned}
                      onChange={(e) =>
                        handleChange(idx, 'totalAssigned', parseInt(e.target.value, 10) || 0)
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 font-semibold mb-0.5">
                      Present Count
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={att.totalAssigned}
                      value={att.present}
                      onChange={(e) =>
                        handleChange(idx, 'present', parseInt(e.target.value, 10) || 0)
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 font-semibold mb-0.5">
                    Follow-up Remarks
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. On duty at sister campus"
                    value={att.remarks}
                    onChange={(e) => handleChange(idx, 'remarks', e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Camp Academic Note
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              placeholder="e.g. Allocated Staff according to their Academic Schedule to Avoid Absentees."
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-md text-xs font-semibold transition"
            >
              Update Attendance Record
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

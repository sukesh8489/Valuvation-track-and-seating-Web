/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { CatalogState, DailyValuationDay, FacultyValuationRecord, UserProfile } from '../types/valuation';
import { getSubjectFullName } from '../utils/subjectLookup';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
} from 'lucide-react';

interface FacultyPersonalPortalProps {
  currentUser: UserProfile;
  dayData: DailyValuationDay;
  catalog?: CatalogState;
  onUpdateRecord: (updated: FacultyValuationRecord) => void;
  onRequestMoreScripts: (subject: string, count: number) => void;
}

export const FacultyPersonalPortal: React.FC<FacultyPersonalPortalProps> = ({
  currentUser,
  dayData,
  catalog,
  onUpdateRecord,
  onRequestMoreScripts,
}) => {
  const myRecords = dayData.records.filter(
    (r) =>
      r.facultyEmail === currentUser.email ||
      r.facultyName.toLowerCase().includes(currentUser.name.toLowerCase()) ||
      r.dept.toUpperCase() === (currentUser.dept || '').toUpperCase()
  );

  const displayRecords =
    myRecords.length > 0
      ? myRecords
      : dayData.records.filter((r) => r.facultyName !== 'NIL').slice(0, 3);

  const [selectedRecordId, setSelectedRecordId] = useState<string>(
    displayRecords[0]?.id || ''
  );

  const activeRecord =
    displayRecords.find((r) => r.id === selectedRecordId) || displayRecords[0];

  // Timer
  const [sessionSeconds, setSessionSeconds] = useState(1440);
  const [isTimerRunning, setIsTimerRunning] = useState(true);
  const [requestSubject, setRequestSubject] = useState('');
  const [requestCount, setRequestCount] = useState(25);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestSentNotice, setRequestSentNotice] = useState(false);

  useEffect(() => {
    if (!isTimerRunning) return;
    const interval: ReturnType<typeof setInterval> = setInterval(() => {
      setSessionSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  const formatTimer = (totalSec: number) => {
    const hours = Math.floor(totalSec / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes
      .toString()
      .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleIncrement = (delta: number) => {
    if (!activeRecord) return;
    const nextVal = Math.min(
      activeRecord.paperIssued,
      Math.max(0, activeRecord.paperCorrected + delta)
    );

    const status =
      activeRecord.paperIssued > 0 && nextVal >= activeRecord.paperIssued
        ? 'Completed'
        : nextVal > 0
        ? 'In-Progress'
        : 'Pending';

    onUpdateRecord({
      ...activeRecord,
      paperCorrected: nextVal,
      status,
      updatedAt: new Date().toLocaleTimeString(),
    });
  };

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onRequestMoreScripts(requestSubject || activeRecord?.subjectCodes[0] || 'GENERAL', requestCount);
    setShowRequestModal(false);
    setRequestSentNotice(true);
    setTimeout(() => setRequestSentNotice(false), 3000);
  };

  if (!activeRecord) {
    return (
      <div className="bg-white rounded p-6 border border-slate-200 text-center text-xs text-slate-400">
        No active script bundles assigned.
      </div>
    );
  }

  const completionPercent =
    activeRecord.paperIssued > 0
      ? Math.round((activeRecord.paperCorrected / activeRecord.paperIssued) * 100)
      : 0;

  return (
    <div className="space-y-3">
      {/* Faculty Bar */}
      <div className="bg-white rounded p-4 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src={currentUser.avatar}
            alt={currentUser.name}
            className="w-10 h-10 rounded-full border border-slate-200 object-cover"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-900">{currentUser.name}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-medium">
                {currentUser.collegeCode}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Department of {currentUser.dept || 'Engineering'}
            </p>
          </div>
        </div>

        {/* Stopwatch */}
        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded text-xs">
          <span className="font-mono text-xs font-bold text-slate-800 tabular-nums">
            {formatTimer(sessionSeconds)}
          </span>
          <button
            type="button"
            onClick={() => setIsTimerRunning(!isTimerRunning)}
            className="p-1 rounded text-slate-600 hover:text-slate-900 transition"
            title={isTimerRunning ? 'Pause Session' : 'Resume Session'}
          >
            {isTimerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Notice */}
      {requestSentNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded text-xs flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
          <span>Bundle request submitted to camp officer.</span>
        </div>
      )}

      {/* Bundle Tabs with Full Subject Names */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {displayRecords.map((r) => {
          const isSelected = r.id === activeRecord.id;
          const firstSubName = getSubjectFullName(r.subjectCodes[0] || '', catalog);

          return (
            <button
              key={r.id}
              onClick={() => setSelectedRecordId(r.id)}
              className={`px-3 py-2 rounded border text-left flex-shrink-0 transition text-xs max-w-xs ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 font-semibold shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="font-mono font-bold truncate">
                {r.subjectCodes.join(', ')}
              </div>
              <div className={`text-[10px] truncate ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                {firstSubName}
              </div>
              <div className={`text-[10px] mt-0.5 tabular-nums ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>
                {r.paperCorrected} / {r.paperIssued} Corrected
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Bundle Card with Full Subject Name */}
      <div className="bg-white rounded border border-slate-200 p-5">
        <div className="border-b border-slate-100 pb-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                Assigned Subject Bundle
              </div>
              {/* Prominent Codes and Full Names */}
              <div className="mt-1 space-y-1">
                {activeRecord.subjectCodes.map((code, cIdx) => {
                  const fullName = getSubjectFullName(code, catalog);
                  return (
                    <div key={cIdx} className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-2">
                      <span className="font-mono font-bold text-sm text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 inline-block w-fit">
                        {code}
                      </span>
                      <span className="text-xs font-semibold text-slate-700">
                        {fullName}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Department of {activeRecord.dept} • {activeRecord.collegeCode}
              </p>
            </div>

            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
              {activeRecord.status}
            </span>
          </div>
        </div>

        {/* Counter */}
        <div className="py-8 text-center max-w-xs mx-auto">
          <div className="text-[11px] text-slate-400 font-medium uppercase tracking-wider mb-1">
            Scripts Valued
          </div>
          <div className="flex items-baseline justify-center gap-1.5">
            <span className="text-5xl font-bold text-slate-900 tabular-nums">
              {activeRecord.paperCorrected}
            </span>
            <span className="text-xl text-slate-400 tabular-nums font-normal">
              / {activeRecord.paperIssued}
            </span>
          </div>

          <div className="w-full bg-slate-100 rounded-full h-1.5 mt-3 overflow-hidden">
            <div
              className="h-1.5 bg-slate-900 rounded-full transition-all"
              style={{ width: `${completionPercent}%` }}
            />
          </div>

          {/* Minimal Fast Buttons */}
          <div className="mt-5 flex items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={() => handleIncrement(1)}
              disabled={activeRecord.paperCorrected >= activeRecord.paperIssued}
              className="py-1 px-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded text-xs font-semibold transition"
            >
              +1
            </button>
            <button
              type="button"
              onClick={() => handleIncrement(5)}
              disabled={activeRecord.paperCorrected >= activeRecord.paperIssued}
              className="py-1 px-3 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 rounded text-xs font-semibold border border-slate-200 transition"
            >
              +5
            </button>
            <button
              type="button"
              onClick={() => handleIncrement(10)}
              disabled={activeRecord.paperCorrected >= activeRecord.paperIssued}
              className="py-1 px-3 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 rounded text-xs font-semibold border border-slate-200 transition"
            >
              +10
            </button>
            <button
              type="button"
              onClick={() => handleIncrement(-1)}
              disabled={activeRecord.paperCorrected <= 0}
              className="p-1 border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-500 rounded transition"
              title="Undo 1 script"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Footer Link */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-400 text-[11px]">
            Target: {activeRecord.timeOut || '4:30 PM'}
          </span>
          <button
            type="button"
            onClick={() => {
              setRequestSubject(activeRecord.subjectCodes[0] || '');
              setShowRequestModal(true);
            }}
            className="text-slate-700 hover:text-slate-950 text-[11px] font-semibold underline decoration-slate-300"
          >
            + Request next bundle
          </button>
        </div>
      </div>

      {/* Minimal Request Modal */}
      {showRequestModal && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4">
          <div className="bg-white rounded max-w-sm w-full p-4 shadow-md border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold text-slate-900 uppercase">Request Script Bundle</h4>
            <form onSubmit={handleRequestSubmit} className="space-y-2.5">
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Subject Code</label>
                <input
                  type="text"
                  required
                  value={requestSubject}
                  onChange={(e) => setRequestSubject(e.target.value.toUpperCase())}
                  className="w-full px-2 py-1 text-xs border border-slate-300 rounded font-mono uppercase"
                />
                {requestSubject && (
                  <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                    {getSubjectFullName(requestSubject, catalog)}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Scripts count</label>
                <input
                  type="number"
                  min="5"
                  max="120"
                  step="5"
                  required
                  value={requestCount}
                  onChange={(e) => setRequestCount(parseInt(e.target.value, 10) || 25)}
                  className="w-full px-2 py-1 text-xs border border-slate-300 rounded"
                />
              </div>

              <div className="pt-1 flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded"
                >
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

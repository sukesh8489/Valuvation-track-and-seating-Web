/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DailyValuationDay } from '../types/valuation';
import { calculateDayOverallSummary } from '../utils/valuationCalculations';
import { Edit3 } from 'lucide-react';

interface DashboardStatsProps {
  dayData: DailyValuationDay;
  onOpenAttendanceModal?: () => void;
}

export const DashboardStats: React.FC<DashboardStatsProps> = ({
  dayData,
  onOpenAttendanceModal,
}) => {
  const summary = calculateDayOverallSummary(
    dayData.records,
    dayData.attendance,
    dayData.previousCumulativeTotal
  );

  return (
    <div className="space-y-3">
      {/* 4 Minimal Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {/* Card 1: Today */}
        <div className="bg-white rounded border border-slate-200 p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Today
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {summary.totalCorrectedToday.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              / {summary.totalIssuedToday.toLocaleString()}
            </span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2.5 overflow-hidden">
            <div
              className="bg-slate-900 h-1.5 rounded-full"
              style={{ width: `${Math.min(100, summary.completionPercentage)}%` }}
            />
          </div>
        </div>

        {/* Card 2: Cumulative */}
        <div className="bg-white rounded border border-slate-200 p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Cumulative
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {summary.totalCumulative.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400">scripts</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-2.5 tabular-nums">
            +{summary.totalCorrectedToday} today
          </div>
        </div>

        {/* Card 3: Attendance */}
        <div className="bg-white rounded border border-slate-200 p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Attendance
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {summary.examinersPresent}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              / {summary.examinersTotal}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-2.5">
            {summary.examinersAbsent === 0 ? 'Full attendance' : `${summary.examinersAbsent} absent`}
          </div>
        </div>

        {/* Card 4: Remaining */}
        <div className="bg-white rounded border border-slate-200 p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Pending
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {summary.totalPendingToday}
            </span>
            <span className="text-xs text-slate-400">scripts</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-2.5">
            {summary.completionPercentage}% completed
          </div>
        </div>
      </div>

      {/* Minimal Attendance Table */}
      <div className="bg-white rounded border border-slate-200 overflow-hidden">
        <div className="px-3.5 py-2 border-b border-slate-200 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-800 uppercase tracking-wider text-[11px]">
            Examiner Attendance
          </span>
          {onOpenAttendanceModal && (
            <button
              type="button"
              onClick={onOpenAttendanceModal}
              className="text-slate-600 hover:text-slate-900 font-medium flex items-center gap-1 text-[11px]"
            >
              <Edit3 className="w-3 h-3" />
              <span>Edit</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-500 border-b border-slate-100 text-[10px] uppercase font-semibold">
              <tr>
                <th className="py-2 px-3.5">College</th>
                <th className="py-2 px-3.5 text-right">Assigned</th>
                <th className="py-2 px-3.5 text-right">Present</th>
                <th className="py-2 px-3.5 text-right">Absent</th>
                <th className="py-2 px-3.5">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dayData.attendance.map((att) => (
                <tr key={att.collegeCode} className="hover:bg-slate-50/60">
                  <td className="py-1.5 px-3.5 font-semibold text-slate-900">
                    {att.collegeCode}
                  </td>
                  <td className="py-1.5 px-3.5 text-right text-slate-600 tabular-nums">
                    {att.totalAssigned}
                  </td>
                  <td className="py-1.5 px-3.5 text-right text-slate-900 font-semibold tabular-nums">
                    {att.present}
                  </td>
                  <td className="py-1.5 px-3.5 text-right tabular-nums">
                    {att.absent > 0 ? (
                      <span className="text-amber-700 font-semibold">{att.absent}</span>
                    ) : (
                      <span className="text-slate-400">0</span>
                    )}
                  </td>
                  <td className="py-1.5 px-3.5 text-slate-500 text-[11px]">
                    {att.remarks || (att.absent === 0 ? 'Present' : 'Absent')}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50/50 font-semibold text-slate-900 border-t border-slate-200 text-xs">
                <td className="py-2 px-3.5 text-[11px] text-slate-500 uppercase">Total</td>
                <td className="py-2 px-3.5 text-right tabular-nums">{summary.examinersTotal}</td>
                <td className="py-2 px-3.5 text-right tabular-nums">{summary.examinersPresent}</td>
                <td className="py-2 px-3.5 text-right tabular-nums">{summary.examinersAbsent}</td>
                <td className="py-2 px-3.5 text-slate-400 font-normal text-[11px] truncate">
                  {dayData.academicNote}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

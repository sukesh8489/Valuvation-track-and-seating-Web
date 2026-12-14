/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Area,
  ComposedChart,
  Bar,
} from 'recharts';
import { DailyValuationDay } from '../types/valuation';
import { calculateDailyTrendData } from '../utils/valuationCalculations';

interface ValuationTrendsChartProps {
  days: DailyValuationDay[];
  currentDate?: string;
  onSelectDate?: (date: string) => void;
}

export const ValuationTrendsChart: React.FC<ValuationTrendsChartProps> = ({
  days,
  onSelectDate,
}) => {
  const [chartMode, setChartMode] = useState<'cumulative' | 'campuses' | 'daily'>('cumulative');

  const trendData = calculateDailyTrendData(days);

  const latestPoint = trendData[trendData.length - 1] || {
    cumulativeCorrected: 0,
    dailyCorrected: 0,
  };
  const totalDays = trendData.length || 1;
  const avgDailyVelocity = Math.round(
    trendData.reduce((acc, d) => acc + d.dailyCorrected, 0) / totalDays
  );

  return (
    <div className="bg-white rounded border border-slate-200 p-4 space-y-3">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
          Valuation Trends
        </span>

        {/* Minimal Mode Selector */}
        <div className="flex items-center bg-slate-100 p-0.5 rounded text-xs">
          <button
            type="button"
            onClick={() => setChartMode('cumulative')}
            className={`px-2.5 py-0.5 rounded transition text-xs ${
              chartMode === 'cumulative'
                ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cumulative
          </button>
          <button
            type="button"
            onClick={() => setChartMode('campuses')}
            className={`px-2.5 py-0.5 rounded transition text-xs ${
              chartMode === 'campuses'
                ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Campus
          </button>
          <button
            type="button"
            onClick={() => setChartMode('daily')}
            className={`px-2.5 py-0.5 rounded transition text-xs ${
              chartMode === 'daily'
                ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daily
          </button>
        </div>
      </div>

      {/* Minimal metrics row */}
      <div className="grid grid-cols-3 gap-3 text-xs">
        <div>
          <span className="text-[10px] text-slate-400 block uppercase font-medium">Cumulative</span>
          <span className="text-base font-bold text-slate-900 tabular-nums">
            {latestPoint.cumulativeCorrected.toLocaleString()}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 block uppercase font-medium">Daily Pace</span>
          <span className="text-base font-bold text-slate-900 tabular-nums">
            {avgDailyVelocity.toLocaleString()}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 block uppercase font-medium">Days</span>
          <span className="text-base font-bold text-slate-900 tabular-nums">
            {totalDays}
          </span>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="w-full h-56 sm:h-64 pt-1">
        <ResponsiveContainer width="100%" height="100%">
          {chartMode === 'cumulative' ? (
            <ComposedChart
              data={trendData}
              margin={{ top: 5, right: 10, left: -10, bottom: 0 }}
              onClick={(e: any) => {
                const clickedDate = e?.activePayload?.[0]?.payload?.date;
                if (clickedDate && onSelectDate) onSelectDate(clickedDate);
              }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="tabLabel"
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="top"
                height={26}
                wrapperStyle={{ fontSize: '11px', color: '#64748b' }}
              />
              <Bar
                dataKey="dailyCorrected"
                name="Daily"
                fill="#cbd5e1"
                radius={[2, 2, 0, 0]}
                barSize={20}
              />
              <Area
                type="monotone"
                dataKey="cumulativeCorrected"
                fill="#1e40af"
                fillOpacity={0.05}
                stroke="none"
              />
              <Line
                type="monotone"
                dataKey="cumulativeCorrected"
                name="Cumulative"
                stroke="#0f172a"
                strokeWidth={2}
                dot={{ r: 3, fill: '#0f172a' }}
                activeDot={{ r: 5 }}
              />
            </ComposedChart>
          ) : chartMode === 'campuses' ? (
            <LineChart
              data={trendData}
              margin={{ top: 5, right: 10, left: -10, bottom: 0 }}
              onClick={(e: any) => {
                const clickedDate = e?.activePayload?.[0]?.payload?.date;
                if (clickedDate && onSelectDate) onSelectDate(clickedDate);
              }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="tabLabel"
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="top"
                height={26}
                wrapperStyle={{ fontSize: '11px' }}
              />
              <Line
                type="monotone"
                dataKey="jecCorrected"
                name="JEC"
                stroke="#0f172a"
                strokeWidth={1.5}
                dot={{ r: 2.5 }}
              />
              <Line
                type="monotone"
                dataKey="jsecCorrected"
                name="JSEC"
                stroke="#2563eb"
                strokeWidth={1.5}
                dot={{ r: 2.5 }}
              />
              <Line
                type="monotone"
                dataKey="jitCorrected"
                name="JIT"
                stroke="#059669"
                strokeWidth={1.5}
                dot={{ r: 2.5 }}
              />
              <Line
                type="monotone"
                dataKey="jcetCorrected"
                name="JCET"
                stroke="#d97706"
                strokeWidth={1.5}
                dot={{ r: 2.5 }}
              />
            </LineChart>
          ) : (
            <ComposedChart
              data={trendData}
              margin={{ top: 5, right: 10, left: -10, bottom: 0 }}
              onClick={(e: any) => {
                const clickedDate = e?.activePayload?.[0]?.payload?.date;
                if (clickedDate && onSelectDate) onSelectDate(clickedDate);
              }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="tabLabel"
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="top"
                height={26}
                wrapperStyle={{ fontSize: '11px' }}
              />
              <Bar
                dataKey="dailyIssued"
                name="Issued"
                fill="#e2e8f0"
                radius={[2, 2, 0, 0]}
                barSize={16}
              />
              <Bar
                dataKey="dailyCorrected"
                name="Corrected"
                fill="#0f172a"
                radius={[2, 2, 0, 0]}
                barSize={16}
              />
            </ComposedChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length > 0) {
    const data = payload[0].payload;
    return (
      <div className="bg-slate-900 text-white p-2 rounded shadow border border-slate-800 text-[11px] min-w-[140px]">
        <div className="font-semibold text-slate-200 border-b border-slate-800 pb-1 mb-1">
          {data.tabLabel} ({data.dateFormatted})
        </div>
        <div className="space-y-0.5">
          <div className="flex justify-between">
            <span className="text-slate-400">Total:</span>
            <span className="font-semibold text-white tabular-nums">{data.cumulativeCorrected}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Day:</span>
            <span className="font-semibold text-slate-200 tabular-nums">{data.dailyCorrected} / {data.dailyIssued}</span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Copy, Check, Calendar } from 'lucide-react';
import { AttendanceRecord, Employee } from '../types.ts';
import { copyAttendanceForExcel } from '../services/api.ts';
import { formatPrettyISTDate } from '../utils/timeUtils.ts';

interface RelieverLogsListProps {
  records: AttendanceRecord[];
  employees: Employee[];
  selectedDateFilter: string;
  onDateFilterChange: (date: string) => void;
}

export const RelieverLogsList: React.FC<RelieverLogsListProps> = ({
  records,
  employees,
  selectedDateFilter,
  onDateFilterChange,
}) => {
  const [isCopied, setIsCopied] = useState(false);

  const empMap = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees]
  );

  const uniqueDates = useMemo(() => {
    return Array.from(new Set(records.map((r) => r.dutyDate)));
  }, [records]);

  const filteredRecords = useMemo(() => {
    let list = [...records];
    if (selectedDateFilter) {
      list = list.filter((r) => r.dutyDate === selectedDateFilter);
    }
    list.sort(
      (a, b) =>
        new Date(b.inTimestamp).getTime() - new Date(a.inTimestamp).getTime()
    );
    return list;
  }, [records, selectedDateFilter]);

  const handleCopy = async () => {
    if (filteredRecords.length === 0) return;
    try {
      await copyAttendanceForExcel(filteredRecords, employees);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  };

  return (
    <section aria-labelledby="reliever-logs-heading" className="space-y-3">
      {/* Header + Date Filter + Copy for Excel */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-baseline gap-2">
          <h2
            id="reliever-logs-heading"
            className="text-sm font-bold text-[#0F2147]"
          >
            Relieving Logs
          </h2>
          <span className="text-xs text-[#4C6082] tabular-nums">
            {filteredRecords.length} entries
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex items-center">
            <Calendar className="w-3.5 h-3.5 text-[#4C6082] absolute left-2.5 pointer-events-none" />
            <select
              aria-label="Filter logs by date"
              value={selectedDateFilter}
              onChange={(e) => onDateFilterChange(e.target.value)}
              className="bg-[#F4F7FC] border border-[#D4DFEF] rounded-lg pl-8 pr-3 py-1.5 min-h-[36px] text-xs font-semibold text-[#0F2147] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2147] cursor-pointer"
            >
              <option value="">All Dates</option>
              {uniqueDates.map((d) => (
                <option key={d} value={d}>
                  {formatPrettyISTDate(d)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            disabled={filteredRecords.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-[#F4F7FC] border border-[#D4DFEF] hover:bg-[#E5ECF7] disabled:opacity-40 text-xs font-semibold text-[#0F2147] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isCopied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Compact Log Rows inspired by reference photo */}
      {filteredRecords.length === 0 ? (
        <div className="bg-[#F4F7FC] border border-[#D4DFEF] rounded-xl py-10 px-4 text-center text-xs text-[#4C6082]">
          No relieving logs recorded for this date yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredRecords.map((r) => {
            const isCompleted = r.status === 'Completed';
            const emp = empMap.get(r.employeeId);
            return (
              <div
                key={r.id}
                className="bg-[#F4F7FC] border border-[#D4DFEF] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
              >
                {/* Left: Guard, Emp ID, Post, Date, Duration */}
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="text-sm font-bold text-[#0F2147] truncate">
                      {r.employeeName}
                    </span>
                    {emp?.badgeNumber && (
                      <span className="text-[11px] font-mono text-[#4C6082] shrink-0">
                        {emp.badgeNumber}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#4C6082] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                    <span className="font-medium text-[#2D4063]">
                      {r.post || 'Phase-1 Reception'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{r.dutyDate}</span>
                    {isCompleted &&
                      r.totalHoursFormatted &&
                      r.totalHoursFormatted !== '-' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#0F2147]">
                            {r.totalHoursFormatted}
                          </span>
                        </>
                      )}
                  </div>
                </div>

                {/* Right: Time In & Time Out columns matching reference photo */}
                <div className="grid grid-cols-2 gap-4 sm:gap-6 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#DDE6F3]">
                  <div>
                    <div className="text-[11px] font-medium text-[#4C6082]">
                      Time In
                    </div>
                    <div className="text-xs font-mono font-semibold text-[#0F2147] tabular-nums mt-0.5 whitespace-nowrap">
                      {r.inTimeFormatted}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-[#4C6082]">
                      Time Out
                    </div>
                    <div
                      className={`text-xs font-mono font-semibold tabular-nums mt-0.5 whitespace-nowrap ${
                        isCompleted ? 'text-[#0F2147]' : 'text-[#244E9C]'
                      }`}
                    >
                      {r.outTimeFormatted || 'Relieving'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

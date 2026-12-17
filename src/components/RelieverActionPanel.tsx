/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  ChevronDown,
  LogIn,
  LogOut,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  Employee,
  AttendanceRecord,
  RELIEVER_POSTS,
  RelieverPost,
} from '../types.ts';
import { recordTimeIn, recordTimeOut } from '../services/api.ts';
import {
  formatISTDate,
  formatShortISTTime,
} from '../utils/timeUtils.ts';

interface RelieverActionPanelProps {
  employees: Employee[];
  attendance: AttendanceRecord[];
  onRefreshData: () => Promise<void>;
}

export const RelieverActionPanel: React.FC<RelieverActionPanelProps> = ({
  employees,
  attendance,
  onRefreshData,
}) => {
  const [selectedEmpId, setSelectedEmpId] = useState<string>(() => {
    const saved = localStorage.getItem('reliever_last_selected_id');
    if (saved && employees.some((e) => e.id === saved && e.isActive)) {
      return saved;
    }
    const defaultEmp =
      employees.find((e) => e.isActive && e.name.toLowerCase().includes('sana')) ||
      employees.find((e) => e.isActive) ||
      employees[0];
    return defaultEmp?.id || 'emp_01';
  });

  const [selectedPost, setSelectedPost] =
    useState<RelieverPost>('Phase-1 Reception');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.isActive),
    [employees]
  );

  const currentEmployee = useMemo(() => {
    return (
      activeEmployees.find((e) => e.id === selectedEmpId) || activeEmployees[0]
    );
  }, [activeEmployees, selectedEmpId]);

  const activeDutyRecord = useMemo(() => {
    if (!currentEmployee) return null;
    return attendance.find(
      (r) =>
        r.employeeId === currentEmployee.id &&
        r.status === 'On Duty' &&
        !r.outTimestamp
    );
  }, [attendance, currentEmployee]);

  const isRelieving = Boolean(activeDutyRecord);

  const handleSelectEmployee = (id: string) => {
    setSelectedEmpId(id);
    localStorage.setItem('reliever_last_selected_id', id);
    setStatusNotice(null);
  };

  const handleTimeIn = async () => {
    if (!currentEmployee || isSubmitting) return;
    setStatusNotice(null);

    if (isRelieving && activeDutyRecord) {
      setStatusNotice({
        kind: 'error',
        text: `${currentEmployee.name} is already relieving since ${formatShortISTTime(
          activeDutyRecord.inTimeFormatted
        )}. Tap Time Out first.`,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await recordTimeIn(currentEmployee.id, selectedPost);
      await onRefreshData();
      setStatusNotice({
        kind: 'success',
        text: `Time In saved for ${currentEmployee.name} at ${formatShortISTTime(
          result.record.inTimeFormatted
        )} · ${result.record.post || selectedPost}`,
      });
    } catch (err: unknown) {
      setStatusNotice({
        kind: 'error',
        text:
          err instanceof Error ? err.message : 'Could not record Time In.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTimeOut = async () => {
    if (!currentEmployee || isSubmitting) return;
    setStatusNotice(null);

    if (!isRelieving) {
      setStatusNotice({
        kind: 'error',
        text: `No active relieving entry for ${currentEmployee.name}. Tap Time In first.`,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await recordTimeOut(currentEmployee.id);
      await onRefreshData();
      setStatusNotice({
        kind: 'success',
        text: `Time Out saved for ${currentEmployee.name} at ${formatShortISTTime(
          result.record.outTimeFormatted || ''
        )} · Duration: ${result.duration?.formatted || result.record.totalHoursFormatted}`,
      });
    } catch (err: unknown) {
      setStatusNotice({
        kind: 'error',
        text:
          err instanceof Error ? err.message : 'Could not record Time Out.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Reliever Details Table (Clean key-value rows inspired by reference) */}
      <section aria-labelledby="reliever-details-heading">
        <h2
          id="reliever-details-heading"
          className="text-sm font-bold text-[#0F2147] mb-2.5 px-0.5"
        >
          Reliever Details
        </h2>

        <div className="bg-[#F4F7FC] border border-[#D4DFEF] rounded-xl divide-y divide-[#D4DFEF] overflow-hidden">
          {/* Guard Name Row */}
          <div className="flex items-center justify-between gap-3 px-4 min-h-[50px]">
            <label
              htmlFor="guard-select"
              className="text-xs font-medium text-[#4C6082] whitespace-nowrap shrink-0"
            >
              Guard Name
            </label>
            <div className="relative flex-1 max-w-[65%] flex items-center justify-end">
              <select
                id="guard-select"
                value={currentEmployee?.id || ''}
                onChange={(e) => handleSelectEmployee(e.target.value)}
                className="w-full text-right bg-transparent text-sm font-bold text-[#0F2147] pr-6 py-2 appearance-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2147] rounded cursor-pointer truncate"
              >
                {activeEmployees.map((emp) => {
                  const empActive = attendance.some(
                    (r) =>
                      r.employeeId === emp.id &&
                      r.status === 'On Duty' &&
                      !r.outTimestamp
                  );
                  return (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                      {empActive ? ' (Relieving)' : ''}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-4 h-4 text-[#4C6082] absolute right-0 pointer-events-none" />
            </div>
          </div>

          {/* Emp ID & Designation Row */}
          <div className="flex items-center justify-between gap-3 px-4 min-h-[46px]">
            <span className="text-xs font-medium text-[#4C6082] whitespace-nowrap shrink-0">
              Emp ID
            </span>
            <span className="text-xs font-mono font-semibold text-[#0F2147] text-right tabular-nums truncate">
              {currentEmployee
                ? `${currentEmployee.badgeNumber} · ${currentEmployee.department}`
                : '-'}
            </span>
          </div>

          {/* Post Relieved Row */}
          <div className="flex items-center justify-between gap-3 px-4 min-h-[50px]">
            <label
              htmlFor="post-select"
              className="text-xs font-medium text-[#4C6082] whitespace-nowrap shrink-0"
            >
              Post Relieved
            </label>
            <div className="relative flex-1 max-w-[65%] flex items-center justify-end">
              <select
                id="post-select"
                value={
                  isRelieving && activeDutyRecord?.post
                    ? activeDutyRecord.post
                    : selectedPost
                }
                disabled={isRelieving}
                onChange={(e) =>
                  setSelectedPost(e.target.value as RelieverPost)
                }
                className={`w-full text-right bg-transparent text-sm font-bold pr-6 py-2 appearance-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2147] rounded truncate ${
                  isRelieving
                    ? 'text-[#4C6082] cursor-not-allowed'
                    : 'text-[#0F2147] cursor-pointer'
                }`}
              >
                {RELIEVER_POSTS.map((post) => (
                  <option key={post} value={post}>
                    {post}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#4C6082] absolute right-0 pointer-events-none" />
            </div>
          </div>

          {/* Status / Date Row */}
          <div className="flex items-center justify-between gap-3 px-4 min-h-[46px]">
            <span className="text-xs font-medium text-[#4C6082] whitespace-nowrap shrink-0">
              Status
            </span>
            <span className="text-xs font-semibold text-[#0F2147] text-right tabular-nums truncate">
              {isRelieving && activeDutyRecord
                ? `Relieving since ${formatShortISTTime(
                    activeDutyRecord.inTimeFormatted
                  )}`
                : `Ready · ${formatISTDate(new Date())}`}
            </span>
          </div>
        </div>
      </section>

      {/* Center Action Card ("What do you want to do?") */}
      <section
        aria-labelledby="action-card-heading"
        className="bg-[#F8FAFE] border border-[#D4DFEF] rounded-2xl p-5 shadow-sm"
      >
        <h2
          id="action-card-heading"
          className="text-base font-bold text-[#0F2147] text-center mb-5"
        >
          What do you want to do?
        </h2>

        <div className="grid grid-cols-2 gap-4">
          {/* Time In Button */}
          <button
            type="button"
            onClick={handleTimeIn}
            disabled={isSubmitting || isRelieving}
            className={`group flex flex-col items-center justify-center gap-2.5 py-4 px-3 min-h-[104px] rounded-xl border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2147] ${
              isRelieving
                ? 'bg-[#EDF2F9] border-[#D4DFEF] text-[#8A9BB8] cursor-not-allowed'
                : 'bg-[#0F2147] border-[#0F2147] text-white hover:bg-[#193266] active:scale-[0.98] shadow-sm cursor-pointer'
            }`}
          >
            {isSubmitting && !isRelieving ? (
              <Loader2 className="w-7 h-7 animate-spin" />
            ) : (
              <LogIn className="w-7 h-7 stroke-[2]" />
            )}
            <div className="text-center">
              <div className="text-sm font-bold leading-tight whitespace-nowrap">
                Time In
              </div>
              <div
                className={`text-[11px] mt-0.5 whitespace-nowrap ${
                  isRelieving ? 'text-[#8A9BB8]' : 'text-[#C5D4EC]'
                }`}
              >
                Start Break
              </div>
            </div>
          </button>

          {/* Time Out Button */}
          <button
            type="button"
            onClick={handleTimeOut}
            disabled={isSubmitting || !isRelieving}
            className={`group flex flex-col items-center justify-center gap-2.5 py-4 px-3 min-h-[104px] rounded-xl border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2147] ${
              !isRelieving
                ? 'bg-[#EDF2F9] border-[#D4DFEF] text-[#8A9BB8] cursor-not-allowed'
                : 'bg-[#0F2147] border-[#0F2147] text-white hover:bg-[#193266] active:scale-[0.98] shadow-sm cursor-pointer'
            }`}
          >
            {isSubmitting && isRelieving ? (
              <Loader2 className="w-7 h-7 animate-spin" />
            ) : (
              <LogOut className="w-7 h-7 stroke-[2]" />
            )}
            <div className="text-center">
              <div className="text-sm font-bold leading-tight whitespace-nowrap">
                Time Out
              </div>
              <div
                className={`text-[11px] mt-0.5 whitespace-nowrap ${
                  !isRelieving ? 'text-[#8A9BB8]' : 'text-[#C5D4EC]'
                }`}
              >
                End Break
              </div>
            </div>
          </button>
        </div>

        {/* Inline Feedback Banner */}
        {statusNotice && (
          <div
            role="status"
            className={`mt-4 rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-start justify-between gap-2 border ${
              statusNotice.kind === 'success'
                ? 'bg-[#ECF7F0] border-[#BBE2CA] text-[#175B34]'
                : 'bg-[#FDF1F1] border-[#F2C6C6] text-[#8E2525]'
            }`}
          >
            <div className="flex items-start gap-2">
              {statusNotice.kind === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{statusNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-[11px] font-bold underline shrink-0 cursor-pointer"
            >
              OK
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

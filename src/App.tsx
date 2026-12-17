/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { RelieverActionPanel } from './components/RelieverActionPanel.tsx';
import { RelieverLogsList } from './components/RelieverLogsList.tsx';
import { Employee, AttendanceRecord } from './types.ts';
import {
  fetchEmployees,
  fetchAttendance,
  exportAttendanceToExcel,
  shareAttendanceExcel,
} from './services/api.ts';
import {
  Loader2,
  RefreshCw,
  AlertCircle,
  Download,
  Share2,
} from 'lucide-react';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';

export default function App() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [empData, attData] = await Promise.all([
        fetchEmployees(),
        fetchAttendance(),
      ]);
      setEmployees(empData);
      setAttendance(attData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [loadData]);

  const recordsToExport = useMemo(() => {
    const list = selectedDateFilter
      ? attendance.filter((r) => r.dutyDate === selectedDateFilter)
      : [...attendance];
    list.sort(
      (a, b) =>
        new Date(b.inTimestamp).getTime() - new Date(a.inTimestamp).getTime()
    );
    return list;
  }, [attendance, selectedDateFilter]);

  const getExportFilename = () => {
    const suffix = selectedDateFilter || 'All';
    return `Security_Reliever_Timings_${suffix}.xlsx`;
  };

  const showTempNotice = (msg: string) => {
    setExportNotice(msg);
    setTimeout(() => setExportNotice(null), 2600);
  };

  const handleDownloadExcel = () => {
    if (recordsToExport.length === 0) return;
    exportAttendanceToExcel(recordsToExport, getExportFilename(), employees);
    showTempNotice('Excel (.xlsx) downloaded');
  };

  const handleShareExcel = async () => {
    if (recordsToExport.length === 0) return;
    try {
      const outcome = await shareAttendanceExcel(
        recordsToExport,
        getExportFilename(),
        employees
      );
      if (outcome === 'downloaded') {
        showTempNotice('Excel (.xlsx) downloaded for sharing');
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      exportAttendanceToExcel(recordsToExport, getExportFilename(), employees);
      showTempNotice('Excel (.xlsx) downloaded');
    }
  };

  return (
    <div className="min-h-screen bg-[#EBF0F7] text-[#0F2147] font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Compact Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-[#EBF0F7]/90 backdrop-blur-md border-b border-[#D4DFEF]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#0F2147] whitespace-nowrap shrink-0">
            Security Reliever
          </h1>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={handleShareExcel}
              disabled={recordsToExport.length === 0}
              aria-label="Share Excel"
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[40px] rounded-full bg-[#F8FAFE] border border-[#CBD8EB] hover:bg-[#DFE7F5] disabled:opacity-40 text-xs font-semibold text-[#0F2147] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadExcel}
              disabled={recordsToExport.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 min-h-[40px] rounded-full bg-[#0F2147] hover:bg-[#193266] disabled:opacity-40 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                <span className="hidden sm:inline">Export </span>Excel
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Optional Toast Strip */}
      {exportNotice && (
        <div className="bg-[#0F2147] text-white text-xs font-medium text-center py-1.5 px-4">
          {exportNotice}
        </div>
      )}

      {/* Connection Error Strip */}
      {error && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 text-xs text-rose-800 flex items-center justify-between max-w-5xl mx-auto">
          <div className="flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadData()}
            className="font-bold underline flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" /> Retry
          </button>
        </div>
      )}

      {/* Main Content: Single column on mobile, balanced 2-column split on desktop */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
        {isLoading && employees.length === 0 ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#0F2147]" />
            <p className="text-sm font-semibold text-[#4C6082]">
              Loading reliever tracker...
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5">
              <RelieverActionPanel
                employees={employees}
                attendance={attendance}
                onRefreshData={loadData}
              />
            </div>

            <div className="lg:col-span-7">
              <RelieverLogsList
                records={attendance}
                employees={employees}
                selectedDateFilter={selectedDateFilter}
                onDateFilterChange={setSelectedDateFilter}
              />
            </div>
          </div>
        )}
      </main>
      <OfflineIndicator />
    </div>
  );
}

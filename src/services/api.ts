/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Employee, AttendanceRecord, DashboardStats } from '../types.ts';
import { getSupabaseClient, getSupabaseCredentials } from '../lib/supabase.ts';
import * as XLSX from 'xlsx';

const API_BASE = '/api';

/**
 * Helper to handle fetch responses
 */
async function handleResponse<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = json.error || `Request failed with status ${res.status}`;
    throw new Error(errorMsg);
  }
  return json;
}

const TRANSIENT_STATUS_CODES = new Set([502, 503, 504]);

async function fetchWithRetry(
  url: string,
  options?: RequestInit,
  retries = 3
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, options);
      if (!TRANSIENT_STATUS_CODES.has(res.status) || attempt === retries) {
        return res;
      }
    } catch (err) {
      lastError = err;
      if (attempt === retries) {
        throw err;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
  }
  throw lastError instanceof Error ? lastError : new Error('Network request failed');
}

// ---------------- EMPLOYEES ----------------

export async function fetchEmployees(activeOnly = false): Promise<Employee[]> {
  const res = await fetchWithRetry(`${API_BASE}/employees?active=${activeOnly}`);
  const data = await handleResponse<{ employees: Employee[] }>(res);

  // If Supabase is configured, check if we should supplement or verify
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      let query = supabase.from('employees').select('*');
      if (activeOnly) {
        query = query.eq('is_active', true);
      }
      const { data: sbData, error } = await query;
      if (!error && sbData && sbData.length > 0) {
        return sbData.map((e: any) => ({
          id: e.id,
          name: e.name,
          badgeNumber: e.badge_number || e.badgeNumber || 'REL-000',
          department: e.department || 'Security Reliever',
          phone: e.phone || '',
          isActive: e.is_active !== undefined ? e.is_active : true,
          createdAt: e.created_at || new Date().toISOString(),
          updatedAt: e.updated_at || new Date().toISOString(),
        }));
      }
    } catch (sbErr) {
      console.warn('Supabase employees query skipped:', sbErr);
    }
  }

  return data.employees;
}

export async function addEmployee(employee: {
  name: string;
  badgeNumber?: string;
  department?: string;
  phone?: string;
}): Promise<Employee> {
  const res = await fetch(`${API_BASE}/employees`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(employee),
  });
  const data = await handleResponse<{ employee: Employee; message: string }>(res);

  // Sync to Supabase if configured
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await supabase.from('employees').upsert({
        id: data.employee.id,
        name: data.employee.name,
        badge_number: data.employee.badgeNumber,
        department: data.employee.department,
        phone: data.employee.phone,
        is_active: data.employee.isActive,
      });
    } catch (e) {
      console.warn('Supabase sync error on addEmployee:', e);
    }
  }

  return data.employee;
}

export async function updateEmployee(
  id: string,
  updates: Partial<Employee>
): Promise<Employee> {
  const res = await fetch(`${API_BASE}/employees/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  const data = await handleResponse<{ employee: Employee; message: string }>(res);

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await supabase
        .from('employees')
        .update({
          name: updates.name,
          badge_number: updates.badgeNumber,
          department: updates.department,
          phone: updates.phone,
          is_active: updates.isActive,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);
    } catch (e) {
      console.warn('Supabase sync error on updateEmployee:', e);
    }
  }

  return data.employee;
}

export async function deactivateEmployee(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/employees/${id}`, {
    method: 'DELETE',
  });
  await handleResponse(res);

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await supabase.from('employees').update({ is_active: false }).eq('id', id);
    } catch (e) {
      console.warn('Supabase sync error on deactivateEmployee:', e);
    }
  }
}

// ---------------- ATTENDANCE ----------------

export async function fetchAttendance(filters?: {
  employeeId?: string;
  date?: string;
  status?: string;
  search?: string;
}): Promise<AttendanceRecord[]> {
  const params = new URLSearchParams();
  if (filters?.employeeId) params.append('employeeId', filters.employeeId);
  if (filters?.date) params.append('date', filters.date);
  if (filters?.status) params.append('status', filters.status);
  if (filters?.search) params.append('search', filters.search);

  const res = await fetchWithRetry(`${API_BASE}/attendance?${params.toString()}`);
  const data = await handleResponse<{ attendance: AttendanceRecord[] }>(res);

  // If Supabase is active, merge or refresh
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      let query = supabase.from('attendance').select('*');
      if (filters?.employeeId) query = query.eq('employee_id', filters.employeeId);
      if (filters?.date) query = query.eq('duty_date', filters.date);
      if (filters?.status) query = query.eq('status', filters.status);

      const { data: sbData, error } = await query.order('in_timestamp', { ascending: false });
      if (!error && sbData && sbData.length > 0) {
        return sbData.map((r: any) => ({
          id: r.id,
          employeeId: r.employee_id || r.employeeId,
          employeeName: r.employee_name || r.employeeName,
          dutyDate: r.duty_date || r.dutyDate,
          inTimestamp: r.in_timestamp || r.inTimestamp,
          inTimeFormatted: r.in_time_formatted || r.inTimeFormatted,
          outTimestamp: r.out_timestamp || r.outTimestamp || null,
          outTimeFormatted: r.out_time_formatted || r.outTimeFormatted || null,
          totalMinutes: r.total_minutes !== undefined ? r.total_minutes : 0,
          totalHoursFormatted: r.total_hours_formatted || r.totalHoursFormatted || '-',
          status: r.status,
          notes: r.notes || '',
          correctedByAdmin: r.corrected_by_admin || false,
          correctionNote: r.correction_note || '',
          createdAt: r.created_at || new Date().toISOString(),
          updatedAt: r.updated_at || new Date().toISOString(),
        }));
      }
    } catch (e) {
      console.warn('Supabase fetchAttendance skipped:', e);
    }
  }

  return data.attendance;
}

export async function recordTimeIn(
  employeeId: string,
  post?: string,
  notes?: string
): Promise<{ record: AttendanceRecord; message: string }> {
  const res = await fetch(`${API_BASE}/attendance/time-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeId, post, notes }),
  });
  const data = await handleResponse<{ success: boolean; record: AttendanceRecord; message: string }>(res);

  // Push to Supabase if available
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await supabase.from('attendance').insert({
        id: data.record.id,
        employee_id: data.record.employeeId,
        employee_name: data.record.employeeName,
        duty_date: data.record.dutyDate,
        in_timestamp: data.record.inTimestamp,
        in_time_formatted: data.record.inTimeFormatted,
        out_timestamp: null,
        out_time_formatted: null,
        total_minutes: 0,
        total_hours_formatted: '-',
        status: 'On Duty',
        notes: data.record.notes || '',
      });
    } catch (e) {
      console.warn('Supabase insert error on recordTimeIn:', e);
    }
  }

  return { record: data.record, message: data.message };
}

export async function recordTimeOut(
  employeeId: string,
  notes?: string
): Promise<{ record: AttendanceRecord; duration: any; message: string }> {
  const res = await fetch(`${API_BASE}/attendance/time-out`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeId, notes }),
  });
  const data = await handleResponse<{ success: boolean; record: AttendanceRecord; duration: any; message: string }>(res);

  // Update in Supabase
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await supabase
        .from('attendance')
        .update({
          out_timestamp: data.record.outTimestamp,
          out_time_formatted: data.record.outTimeFormatted,
          total_minutes: data.record.totalMinutes,
          total_hours_formatted: data.record.totalHoursFormatted,
          status: 'Completed',
          notes: data.record.notes || '',
          updated_at: new Date().toISOString(),
        })
        .eq('id', data.record.id);
    } catch (e) {
      console.warn('Supabase update error on recordTimeOut:', e);
    }
  }

  return { record: data.record, duration: data.duration, message: data.message };
}

export async function updateAttendanceRecord(
  id: string,
  updates: Partial<AttendanceRecord> & { inTimestamp?: string; outTimestamp?: string }
): Promise<{ record: AttendanceRecord; message: string }> {
  const res = await fetch(`${API_BASE}/attendance/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  const data = await handleResponse<{ record: AttendanceRecord; message: string }>(res);

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await supabase
        .from('attendance')
        .update({
          duty_date: data.record.dutyDate,
          in_time_formatted: data.record.inTimeFormatted,
          out_time_formatted: data.record.outTimeFormatted,
          total_minutes: data.record.totalMinutes,
          total_hours_formatted: data.record.totalHoursFormatted,
          status: data.record.status,
          notes: data.record.notes,
          corrected_by_admin: true,
          correction_note: data.record.correctionNote,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);
    } catch (e) {
      console.warn('Supabase update error on updateAttendanceRecord:', e);
    }
  }

  return data;
}

export async function deleteAttendanceRecord(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/attendance/${id}`, {
    method: 'DELETE',
  });
  await handleResponse(res);

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await supabase.from('attendance').delete().eq('id', id);
    } catch (e) {
      console.warn('Supabase delete error on deleteAttendanceRecord:', e);
    }
  }
}

// ---------------- DASHBOARD STATS ----------------

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const res = await fetchWithRetry(`${API_BASE}/stats`);
  return handleResponse<DashboardStats>(res);
}

// ---------------- EXPORT & REPORTS ----------------

function mapRecordsToExcelRows(
  records: AttendanceRecord[],
  employees: Employee[] = []
) {
  const empMap = new Map(employees.map((e) => [e.id, e]));
  return records.map((r, index) => {
    const emp = empMap.get(r.employeeId);
    return {
      'S.No': index + 1,
      'Emp ID': emp?.badgeNumber || '',
      'Guard Name': r.employeeName,
      'Designation': emp?.department || '',
      'Relieved Post': r.post || 'Phase-1 Reception',
      'Date (IST)': r.dutyDate,
      'Relieved From (IST)': r.inTimeFormatted,
      'Relieved Till (IST)': r.outTimeFormatted || 'Currently Relieving',
      'Break Duration': r.totalHoursFormatted,
      'Duration (Mins)': r.status === 'Completed' ? r.totalMinutes : 0,
      'Status': r.status === 'On Duty' ? 'Relieving' : r.status,
    };
  });
}

export function buildAttendanceWorkbookBlob(
  records: AttendanceRecord[],
  employees: Employee[] = []
): Blob {
  const rows = mapRecordsToExcelRows(records, employees);
  const worksheet = XLSX.utils.json_to_sheet(rows);

  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 22 },
    { wch: 14 },
    { wch: 22 },
    { wch: 14 },
    { wch: 18 },
    { wch: 20 },
    { wch: 16 },
    { wch: 15 },
    { wch: 14 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Reliever Timings');
  const wbArray = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });

  return new Blob([wbArray], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAttendanceToExcel(
  records: AttendanceRecord[],
  filename = 'Security_Reliever_Timings.xlsx',
  employees: Employee[] = []
): void {
  const blob = buildAttendanceWorkbookBlob(records, employees);
  triggerBlobDownload(blob, filename);
}

export async function shareAttendanceExcel(
  records: AttendanceRecord[],
  filename = 'Security_Reliever_Timings.xlsx',
  employees: Employee[] = []
): Promise<'shared' | 'downloaded'> {
  const blob = buildAttendanceWorkbookBlob(records, employees);
  const file = new File([blob], filename, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    await navigator.share({
      title: 'Security Reliever Timings',
      text: `Reliever break & post relief log (${records.length} entries)`,
      files: [file],
    });
    return 'shared';
  }

  // Fallback: download the .xlsx file directly if browser doesn't support native file sharing
  triggerBlobDownload(blob, filename);
  return 'downloaded';
}

export async function copyAttendanceForExcel(
  records: AttendanceRecord[],
  employees: Employee[] = []
): Promise<void> {
  const rows = mapRecordsToExcelRows(records, employees);
  const headers = Object.keys(
    rows[0] || {
      'S.No': 1,
      'Emp ID': '',
      'Guard Name': '',
      Designation: '',
      'Relieved Post': '',
      'Date (IST)': '',
      'Relieved From (IST)': '',
      'Relieved Till (IST)': '',
      'Break Duration': '',
      'Duration (Mins)': 0,
      Status: '',
    }
  );
  const tsvLines = [
    headers.join('\t'),
    ...rows.map((row) =>
      headers
        .map((h) => String((row as Record<string, unknown>)[h] ?? '').replace(/[\t\r\n]+/g, ' '))
        .join('\t')
    ),
  ];
  await navigator.clipboard.writeText(tsvLines.join('\n'));
}

export function exportAttendanceToCSV(
  records: AttendanceRecord[],
  filename = 'Security_Reliever_Timings.csv',
  employees: Employee[] = []
): void {
  const empMap = new Map(employees.map((e) => [e.id, e]));
  const headers = [
    'S.No',
    'Emp ID',
    'Guard Name',
    'Designation',
    'Relieved Post',
    'Date (IST)',
    'Relieved From (IST)',
    'Relieved Till (IST)',
    'Break Duration',
    'Duration (Mins)',
    'Status',
  ];
  const csvRows = [
    headers.join(','),
    ...records.map((r, idx) => {
      const emp = empMap.get(r.employeeId);
      return [
        idx + 1,
        `"${(emp?.badgeNumber || '').replace(/"/g, '""')}"`,
        `"${r.employeeName.replace(/"/g, '""')}"`,
        `"${(emp?.department || '').replace(/"/g, '""')}"`,
        `"${(r.post || 'Phase-1 Reception').replace(/"/g, '""')}"`,
        `"${r.dutyDate}"`,
        `"${r.inTimeFormatted}"`,
        `"${r.outTimeFormatted || 'Currently Relieving'}"`,
        `"${r.totalHoursFormatted}"`,
        r.status === 'Completed' ? r.totalMinutes : 0,
        `"${r.status === 'On Duty' ? 'Relieving' : r.status}"`,
      ].join(',');
    }),
  ];

  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename);
}



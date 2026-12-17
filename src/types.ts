/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Employee {
  id: string;
  name: string;
  badgeNumber: string;
  department: string;
  phone?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type DutyStatus = 'On Duty' | 'Completed' | 'Pending';

export const RELIEVER_POSTS = [
  'Phase-1 Reception',
  'Phase-2 Reception',
  'SYF',
  'FISERV',
  '11th Floor Reception',
  'Parking B3',
] as const;

export type RelieverPost = typeof RELIEVER_POSTS[number];

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  dutyDate: string; // Indian format: DD-MM-YYYY
  inTimestamp: string; // ISO string
  inTimeFormatted: string; // 12-hr format: hh:mm:ss A (IST)
  outTimestamp: string | null; // ISO string or null
  outTimeFormatted: string | null; // 12-hr format: hh:mm:ss A (IST) or null
  totalMinutes: number; // 0 if on duty
  totalHoursFormatted: string; // e.g. "8 hrs 15 mins" or "-"
  status: DutyStatus;
  post?: RelieverPost | string; // The post being relieved (strictly chosen from the 6 official posts)
  notes?: string;
  correctedByAdmin?: boolean;
  correctionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalRegisteredEmployees: number;
  employeesOnDuty: number;
  completedEntriesToday: number;
  notCheckedInCount: number;
  totalDutyHoursToday: number; // in hours (decimal)
  totalDutyMinutesToday: number;
  activeRelievers: Array<{
    recordId: string;
    employeeId: string;
    employeeName: string;
    inTimeFormatted: string;
    inTimestamp: string;
    dutyDate: string;
    elapsedMinutes: number;
    elapsedFormatted: string;
  }>;
}

export interface DailyReportItem {
  employeeName: string;
  dutyDate: string;
  inTime: string;
  outTime: string;
  totalHours: string;
  status: DutyStatus;
  notes?: string;
}

export interface MonthlyReportItem {
  employeeId: string;
  employeeName: string;
  totalDutyDays: number;
  totalMinutes: number;
  totalHoursFormatted: string;
  totalHoursDecimal: number;
  completedShifts: number;
  pendingOrActiveShifts: number;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  isConnected: boolean;
  lastSyncedAt?: string;
  isConfigured: boolean;
}

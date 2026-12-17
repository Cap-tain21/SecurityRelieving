/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Employee, AttendanceRecord } from '../types.ts';

let cachedClient: SupabaseClient | null = null;
let cachedConfig: { url: string; anonKey: string } | null = null;

export function getSupabaseCredentials(): { url: string; anonKey: string; isConfigured: boolean } {
  // Check env vars first
  const envUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

  // Check localStorage overrides configured in Admin Settings
  let storedUrl = '';
  let storedKey = '';
  try {
    storedUrl = (localStorage.getItem('reliever_supabase_url') || '').trim();
    storedKey = (localStorage.getItem('reliever_supabase_anon_key') || '').trim();
  } catch (e) {
    // Ignore storage errors in restrictive environments
  }

  const url = storedUrl || envUrl;
  const anonKey = storedKey || envKey;
  const isConfigured = Boolean(url && anonKey && url.startsWith('http'));

  return { url, anonKey, isConfigured };
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) {
    return null;
  }

  if (cachedClient && cachedConfig && cachedConfig.url === url && cachedConfig.anonKey === anonKey) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(url, anonKey, {
      auth: { persistSession: true },
    });
    cachedConfig = { url, anonKey };
    return cachedClient;
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err);
    return null;
  }
}

export async function testSupabaseConnection(url: string, anonKey: string): Promise<{ success: boolean; message: string }> {
  try {
    if (!url || !anonKey) {
      return { success: false, message: 'URL and Anon Key are required.' };
    }
    const testClient = createClient(url, anonKey);
    // Attempt a light read from employees table
    const { error } = await testClient.from('employees').select('id').limit(1);
    if (error) {
      // If table doesn't exist yet, but credentials work, error code might be 42P01 (relation does not exist)
      if (error.code === '42P01') {
        return {
          success: true,
          message: 'Connected to Supabase! (Database tables need to be created using the SQL script below)',
        };
      }
      return { success: false, message: error.message || 'Supabase query error' };
    }
    return { success: true, message: 'Successfully connected and verified Supabase database!' };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, message: msg };
  }
}

/**
 * Complete, copyable SQL schema script for Supabase
 */
export const SUPABASE_SQL_MIGRATION = `-- ==========================================
-- Security Reliever Duty Tracker - Supabase SQL Schema
-- Run this in your Supabase Project -> SQL Editor
-- ==========================================

-- 1. Create Employees Table
CREATE TABLE IF NOT EXISTS public.employees (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    badge_number TEXT,
    department TEXT DEFAULT 'Security Reliever',
    phone TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create Attendance Records Table
CREATE TABLE IF NOT EXISTS public.attendance (
    id TEXT PRIMARY KEY,
    employee_id TEXT REFERENCES public.employees(id) ON DELETE CASCADE,
    employee_name TEXT NOT NULL,
    duty_date TEXT NOT NULL,
    in_timestamp TIMESTAMPTZ NOT NULL,
    in_time_formatted TEXT NOT NULL,
    out_timestamp TIMESTAMPTZ,
    out_time_formatted TEXT,
    total_minutes INTEGER DEFAULT 0,
    total_hours_formatted TEXT DEFAULT '-',
    status TEXT NOT NULL DEFAULT 'On Duty',
    notes TEXT,
    corrected_by_admin BOOLEAN DEFAULT FALSE,
    correction_note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create Indexes for High Performance Queries
CREATE INDEX IF NOT EXISTS idx_attendance_duty_date ON public.attendance(duty_date);
CREATE INDEX IF NOT EXISTS idx_attendance_employee_id ON public.attendance(employee_id);
CREATE INDEX IF NOT EXISTS idx_attendance_status ON public.attendance(status);
CREATE INDEX IF NOT EXISTS idx_employees_name ON public.employees(name);

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

-- 5. Policies: Allow Anonymous & Authenticated read/write for Reliever Duty operations
CREATE POLICY "Allow public select on employees" ON public.employees FOR SELECT USING (true);
CREATE POLICY "Allow public insert on employees" ON public.employees FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on employees" ON public.employees FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on employees" ON public.employees FOR DELETE USING (true);

CREATE POLICY "Allow public select on attendance" ON public.attendance FOR SELECT USING (true);
CREATE POLICY "Allow public insert on attendance" ON public.attendance FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on attendance" ON public.attendance FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on attendance" ON public.attendance FOR DELETE USING (true);

-- 6. Seed the 22 Predefined Security Relievers
INSERT INTO public.employees (id, name, badge_number, department, is_active)
VALUES
    ('emp_01', 'Sana Bee', 'REL-001', 'Security Reliever', true),
    ('emp_02', 'Dharitri Das', 'REL-002', 'Security Reliever', true),
    ('emp_03', 'Chandramukhi', 'REL-003', 'Security Reliever', true),
    ('emp_04', 'Suchisimtha Das', 'REL-004', 'Security Reliever', true),
    ('emp_05', 'Ramesh Kumar', 'REL-005', 'Security Reliever', true),
    ('emp_06', 'Vislavath Kaveri', 'REL-006', 'Security Reliever', true),
    ('emp_07', 'Om Kumar', 'REL-007', 'Security Reliever', true),
    ('emp_08', 'Anil Uthan Singh', 'REL-008', 'Security Reliever', true),
    ('emp_09', 'Neha Kumari', 'REL-009', 'Security Reliever', true),
    ('emp_10', 'Ambica P', 'REL-010', 'Security Reliever', true),
    ('emp_11', 'Peruka Renuka', 'REL-011', 'Security Reliever', true),
    ('emp_12', 'Himanshu', 'REL-012', 'Security Reliever', true),
    ('emp_13', 'Fakrul Islam', 'REL-013', 'Security Reliever', true),
    ('emp_14', 'Surya Pratap', 'REL-014', 'Security Reliever', true),
    ('emp_15', 'SR Parida', 'REL-015', 'Security Reliever', true),
    ('emp_16', 'Liyes Ahmed', 'REL-016', 'Security Reliever', true),
    ('emp_17', 'Anand Kumar', 'REL-017', 'Security Reliever', true),
    ('emp_18', 'Sujoy Biswas', 'REL-018', 'Security Reliever', true),
    ('emp_19', 'Mahadev Bown', 'REL-019', 'Security Reliever', true),
    ('emp_20', 'Rahul Kumar', 'REL-020', 'Security Reliever', true),
    ('emp_21', 'Anisur Rahman', 'REL-021', 'Security Reliever', true),
    ('emp_22', 'Babulal H', 'REL-022', 'Security Reliever', true)
ON CONFLICT (id) DO NOTHING;
`;

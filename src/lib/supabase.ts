/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedConfig: { url: string; anonKey: string } | null = null;

export function getSupabaseCredentials(): { url: string; anonKey: string; isConfigured: boolean } {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

  const isConfigured = Boolean(envUrl && envKey && envUrl.startsWith('http'));

  return { url: envUrl, anonKey: envKey, isConfigured };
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

/**
 * Hardened Supabase SQL Schema matching the 26-guard roster and 6 posts
 */
export const SUPABASE_SQL_MIGRATION = `-- ==========================================
-- Security Reliever Duty Tracker - Hardened Supabase SQL Schema
-- Run this in your Supabase Project -> SQL Editor
-- ==========================================

-- 1. Create Employees Table
CREATE TABLE IF NOT EXISTS public.employees (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    badge_number TEXT NOT NULL,
    department TEXT NOT NULL DEFAULT 'Male Guard',
    phone TEXT DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create Attendance Records Table
CREATE TABLE IF NOT EXISTS public.attendance (
    id TEXT PRIMARY KEY,
    employee_id TEXT NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
    employee_name TEXT NOT NULL,
    duty_date TEXT NOT NULL,
    in_timestamp TIMESTAMPTZ NOT NULL,
    in_time_formatted TEXT NOT NULL,
    out_timestamp TIMESTAMPTZ,
    out_time_formatted TEXT,
    total_minutes INTEGER DEFAULT 0,
    total_hours_formatted TEXT DEFAULT '-',
    status TEXT NOT NULL DEFAULT 'On Duty' CHECK (status IN ('On Duty', 'Completed')),
    post TEXT NOT NULL DEFAULT 'Phase-1 Reception' CHECK (post IN (
      'Phase-1 Reception',
      'Phase-2 Reception',
      'SYF',
      'FISERV',
      '11th Floor Reception',
      'Parking B3'
    )),
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Indexes
CREATE INDEX IF NOT EXISTS idx_attendance_duty_date ON public.attendance(duty_date);
CREATE INDEX IF NOT EXISTS idx_attendance_employee_id ON public.attendance(employee_id);
CREATE INDEX IF NOT EXISTS idx_attendance_status ON public.attendance(status);

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

-- 5. Least-Privilege Policies (No public DELETE or employee tampering)
DROP POLICY IF EXISTS "Allow public select on employees" ON public.employees;
DROP POLICY IF EXISTS "Allow public insert on employees" ON public.employees;
DROP POLICY IF EXISTS "Allow public update on employees" ON public.employees;
DROP POLICY IF EXISTS "Allow public delete on employees" ON public.employees;

CREATE POLICY "Read active employees only"
  ON public.employees FOR SELECT
  USING (is_active = true);

DROP POLICY IF EXISTS "Allow public select on attendance" ON public.attendance;
DROP POLICY IF EXISTS "Allow public insert on attendance" ON public.attendance;
DROP POLICY IF EXISTS "Allow public update on attendance" ON public.attendance;
DROP POLICY IF EXISTS "Allow public delete on attendance" ON public.attendance;

CREATE POLICY "Read attendance logs"
  ON public.attendance FOR SELECT
  USING (true);

CREATE POLICY "Insert Time In only"
  ON public.attendance FOR INSERT
  WITH CHECK (status = 'On Duty' AND out_timestamp IS NULL);

CREATE POLICY "Update Time Out on active shifts only"
  ON public.attendance FOR UPDATE
  USING (status = 'On Duty' AND out_timestamp IS NULL)
  WITH CHECK (status = 'Completed' AND out_timestamp IS NOT NULL);

-- 6. Seed the 26 Guards / Fire Marshal (no supervisors, no red-marked entries)
INSERT INTO public.employees (id, name, badge_number, department, is_active)
VALUES
    ('emp_23', 'Mounika G', 'TRN0010457', 'Lady Guard', true),
    ('emp_01', 'Sana Bee', 'SIS0134675', 'Lady Guard', true),
    ('emp_02', 'Dharitri Das', 'SIS0107110', 'Lady Guard', true),
    ('emp_03', 'Chandramukhi', 'SIS0024788', 'Lady Guard', true),
    ('emp_04', 'Suchisimtha Das', 'SIS0056123', 'Lady Guard', true),
    ('emp_05', 'Ramesh Kumar', 'SIS0060623', 'Male Guard', true),
    ('emp_15', 'SR Parida', 'HNC005423', 'Male Guard', true),
    ('emp_18', 'Sujoy Biswas', 'SIS0031953', 'Male Guard', true),
    ('emp_06', 'Vislavath Kaveri', 'SIS0024787', 'Lady Guard', true),
    ('emp_07', 'Om Kumar', 'SIS0024870', 'Male Guard', true),
    ('emp_08', 'Anil Uthan Singh', 'SIS0024792', 'Male Guard', true),
    ('emp_10', 'Ambica P', 'SIS00204824', 'Lady Guard', true),
    ('emp_20', 'Rahul Kumar Mishra', 'TRN0010411', 'Male Guard', true),
    ('emp_09', 'Neha Kumari', 'SIS0035127', 'Lady Guard', true),
    ('emp_11', 'Renuka P', 'SIS0025140', 'Lady Guard', true),
    ('emp_14', 'Surya Pratap Parida', 'SIS0179496', 'Male Guard', true),
    ('emp_24', 'Vinod Kumar Singh', 'SIS0249756', 'Male Guard', true),
    ('emp_12', 'Himanshu Kumar', 'SIS0067721', 'Male Guard', true),
    ('emp_16', 'Layes Ahmed', 'SIS0155475', 'Male Guard', true),
    ('emp_17', 'Anand Kumar', 'SIS0010480', 'Male Guard', true),
    ('emp_19', 'Mahadev Bauri', 'HUP003863', 'Male Guard', true),
    ('emp_21', 'Anisur Rahman', 'SIS0225030', 'Male Guard', true),
    ('emp_25', 'Ashad Ulla', 'SIS0171572', 'Male Guard', true),
    ('emp_26', 'Syed Riyaz', 'SIS0222996', 'Fire Marshal', true),
    ('emp_27', 'Bihari Vishwakarma', 'HYD006549', 'Male Guard', true),
    ('emp_28', 'Ravali P', 'SIS0158446', 'Lady Guard', true)
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    badge_number = EXCLUDED.badge_number,
    department = EXCLUDED.department,
    is_active = EXCLUDED.is_active;
`;

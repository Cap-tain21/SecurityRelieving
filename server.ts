/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json());

// Path to local fallback store (ignored by Git)
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'reliever_db.json');

const OFFICIAL_POSTS = [
  'Phase-1 Reception',
  'Phase-2 Reception',
  'SYF',
  'FISERV',
  '11th Floor Reception',
  'Parking B3',
] as const;

interface ServerEmployee {
  id: string;
  name: string;
  badgeNumber: string;
  department: string;
  phone?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ServerAttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  dutyDate: string;
  inTimestamp: string;
  inTimeFormatted: string;
  outTimestamp: string | null;
  outTimeFormatted: string | null;
  totalMinutes: number;
  totalHoursFormatted: string;
  status: 'On Duty' | 'Completed' | 'Pending';
  post: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

const ROSTER_VERSION = 2;

// Predefined 26 Guards / Fire Marshal (no supervisors, no red-highlighted entries)
const INITIAL_EMPLOYEES: ServerEmployee[] = [
  { id: 'emp_23', name: 'Mounika G', badgeNumber: 'TRN0010457', department: 'Lady Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_01', name: 'Sana Bee', badgeNumber: 'SIS0134675', department: 'Lady Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_02', name: 'Dharitri Das', badgeNumber: 'SIS0107110', department: 'Lady Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_03', name: 'Chandramukhi', badgeNumber: 'SIS0024788', department: 'Lady Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_04', name: 'Suchisimtha Das', badgeNumber: 'SIS0056123', department: 'Lady Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_05', name: 'Ramesh Kumar', badgeNumber: 'SIS0060623', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_15', name: 'SR Parida', badgeNumber: 'HNC005423', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_18', name: 'Sujoy Biswas', badgeNumber: 'SIS0031953', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_06', name: 'Vislavath Kaveri', badgeNumber: 'SIS0024787', department: 'Lady Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_07', name: 'Om Kumar', badgeNumber: 'SIS0024870', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_08', name: 'Anil Uthan Singh', badgeNumber: 'SIS0024792', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_10', name: 'Ambica P', badgeNumber: 'SIS00204824', department: 'Lady Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_20', name: 'Rahul Kumar Mishra', badgeNumber: 'TRN0010411', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_09', name: 'Neha Kumari', badgeNumber: 'SIS0035127', department: 'Lady Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_11', name: 'Renuka P', badgeNumber: 'SIS0025140', department: 'Lady Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_14', name: 'Surya Pratap Parida', badgeNumber: 'SIS0179496', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_24', name: 'Vinod Kumar Singh', badgeNumber: 'SIS0249756', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_12', name: 'Himanshu Kumar', badgeNumber: 'SIS0067721', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_16', name: 'Layes Ahmed', badgeNumber: 'SIS0155475', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_17', name: 'Anand Kumar', badgeNumber: 'SIS0010480', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_19', name: 'Mahadev Bauri', badgeNumber: 'HUP003863', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_21', name: 'Anisur Rahman', badgeNumber: 'SIS0225030', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_25', name: 'Ashad Ulla', badgeNumber: 'SIS0171572', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_26', name: 'Syed Riyaz', badgeNumber: 'SIS0222996', department: 'Fire Marshal', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_27', name: 'Bihari Vishwakarma', badgeNumber: 'HYD006549', department: 'Male Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
  { id: 'emp_28', name: 'Ravali P', badgeNumber: 'SIS0158446', department: 'Lady Guard', phone: '', isActive: true, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' },
];

interface DatabaseData {
  rosterVersion?: number;
  employees: ServerEmployee[];
  attendance: ServerAttendanceRecord[];
}

// Primary Cloud Supabase Client (when configured via env vars)
function getServerSupabase(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!url || !key || !url.startsWith('http')) {
    return null;
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

const serverSupabase = getServerSupabase();

// Helpers for Indian Standard Time (IST, UTC+05:30)
const IST_TIMEZONE = 'Asia/Kolkata';

function getISTDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const year = parts.find((p) => p.type === 'year')?.value || '2025';
  return `${day}-${month}-${year}`;
}

function getISTTime(date = new Date()): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);
}

function calculateDuration(inIso: string, outIso: string) {
  const inTime = new Date(inIso).getTime();
  const outTime = new Date(outIso).getTime();
  const diffMs = Math.max(0, outTime - inTime);
  const minutes = Math.floor(diffMs / (1000 * 60));
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  const formatted =
    hours === 0 && remainingMinutes === 0
      ? '< 1 min'
      : hours === 0
        ? `${remainingMinutes} min${remainingMinutes !== 1 ? 's' : ''}`
        : `${hours} hr${hours !== 1 ? 's' : ''} ${remainingMinutes} min${remainingMinutes !== 1 ? 's' : ''}`;
  const decimalHours = parseFloat((minutes / 60).toFixed(2));
  return { minutes, hours, remainingMinutes, formatted, decimalHours };
}

// Local Fallback Database Helpers (used only when Supabase env vars are not set)
function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readLocalDb(): DatabaseData {
  ensureDataDir();
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed: DatabaseData = JSON.parse(raw);

      if (parsed.rosterVersion !== ROSTER_VERSION) {
        const empMap = new Map(INITIAL_EMPLOYEES.map((e) => [e.id, e]));
        parsed.rosterVersion = ROSTER_VERSION;
        parsed.employees = INITIAL_EMPLOYEES;
        parsed.attendance = (parsed.attendance || []).map((rec) => {
          const updatedEmp = empMap.get(rec.employeeId);
          return updatedEmp ? { ...rec, employeeName: updatedEmp.name } : rec;
        });
        writeLocalDb(parsed);
      }

      return parsed;
    }
  } catch (err) {
    console.error('Error reading local database file:', err);
  }

  const initialData: DatabaseData = {
    rosterVersion: ROSTER_VERSION,
    employees: INITIAL_EMPLOYEES,
    attendance: [],
  };
  writeLocalDb(initialData);
  return initialData;
}

function writeLocalDb(data: DatabaseData): void {
  ensureDataDir();
  try {
    const tempFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempFile, DB_FILE);
  } catch (err) {
    console.error('Error writing local database:', err);
  }
}

function mapSupabaseEmployee(e: any): ServerEmployee {
  return {
    id: e.id,
    name: e.name,
    badgeNumber: e.badge_number || '',
    department: e.department || 'Male Guard',
    phone: e.phone || '',
    isActive: e.is_active !== undefined ? Boolean(e.is_active) : true,
    createdAt: e.created_at || new Date().toISOString(),
    updatedAt: e.updated_at || new Date().toISOString(),
  };
}

function mapSupabaseAttendance(r: any): ServerAttendanceRecord {
  return {
    id: r.id,
    employeeId: r.employee_id,
    employeeName: r.employee_name,
    dutyDate: r.duty_date,
    inTimestamp: r.in_timestamp,
    inTimeFormatted: r.in_time_formatted,
    outTimestamp: r.out_timestamp || null,
    outTimeFormatted: r.out_time_formatted || null,
    totalMinutes: r.total_minutes ?? 0,
    totalHoursFormatted: r.total_hours_formatted || '-',
    status: r.status,
    post: r.post || 'Phase-1 Reception',
    notes: r.notes || '',
    createdAt: r.created_at || new Date().toISOString(),
    updatedAt: r.updated_at || new Date().toISOString(),
  };
}

async function getAllEmployees(activeOnly = false): Promise<ServerEmployee[]> {
  if (serverSupabase) {
    let query = serverSupabase.from('employees').select('*');
    if (activeOnly) query = query.eq('is_active', true);
    const { data, error } = await query;
    if (!error && data && data.length > 0) {
      return data.map(mapSupabaseEmployee);
    }
  }
  const db = readLocalDb();
  return activeOnly ? db.employees.filter((e) => e.isActive) : db.employees;
}

async function getAllAttendance(): Promise<ServerAttendanceRecord[]> {
  if (serverSupabase) {
    const { data, error } = await serverSupabase
      .from('attendance')
      .select('*')
      .order('in_timestamp', { ascending: false });
    if (!error && data) {
      return data.map(mapSupabaseAttendance);
    }
  }
  const db = readLocalDb();
  return [...db.attendance].sort(
    (a, b) => new Date(b.inTimestamp).getTime() - new Date(a.inTimestamp).getTime()
  );
}

// ---------------- REST API ROUTES (No open admin/delete routes) ----------------

app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    storage: serverSupabase ? 'supabase' : 'local',
    serverTime: new Date().toISOString(),
    istTime: getISTTime(),
    istDate: getISTDate(),
  });
});

app.get('/api/employees', async (req: Request, res: Response) => {
  try {
    const onlyActive = req.query.active === 'true';
    const employees = await getAllEmployees(onlyActive);
    res.json({ employees });
  } catch (err) {
    console.error('GET /api/employees error:', err);
    res.status(500).json({ error: 'Failed to load guard roster.' });
  }
});

app.get('/api/attendance', async (req: Request, res: Response) => {
  try {
    let records = await getAllAttendance();

    if (req.query.employeeId) {
      records = records.filter((r) => r.employeeId === req.query.employeeId);
    }
    if (req.query.date) {
      records = records.filter((r) => r.dutyDate === req.query.date);
    }
    if (req.query.status) {
      records = records.filter((r) => r.status === req.query.status);
    }
    if (req.query.search) {
      const q = String(req.query.search).toLowerCase();
      records = records.filter((r) => r.employeeName.toLowerCase().includes(q));
    }

    res.json({ attendance: records });
  } catch (err) {
    console.error('GET /api/attendance error:', err);
    res.status(500).json({ error: 'Failed to load attendance logs.' });
  }
});

app.post('/api/attendance/time-in', async (req: Request, res: Response) => {
  try {
    const { employeeId, notes, post } = req.body || {};
    if (!employeeId || typeof employeeId !== 'string') {
      return res.status(400).json({ error: 'Employee ID is required.' });
    }

    const cleanPost = typeof post === 'string' ? post.trim() : 'Phase-1 Reception';
    if (!OFFICIAL_POSTS.includes(cleanPost as (typeof OFFICIAL_POSTS)[number])) {
      return res.status(400).json({ error: 'Invalid post selected.' });
    }

    const employees = await getAllEmployees();
    const employee = employees.find((e) => e.id === employeeId);
    if (!employee) {
      return res.status(404).json({ error: 'Guard not found.' });
    }
    if (!employee.isActive) {
      return res.status(400).json({ error: 'This guard is marked inactive.' });
    }

    const existingRecords = await getAllAttendance();
    const activeRecord = existingRecords.find(
      (r) => r.employeeId === employeeId && r.status === 'On Duty' && !r.outTimestamp
    );
    if (activeRecord) {
      return res.status(400).json({
        error: `${employee.name} is already relieving since ${activeRecord.inTimeFormatted}. Tap Time Out first.`,
        activeRecord,
      });
    }

    const now = new Date();
    const inTimeFormatted = getISTTime(now);
    const dutyDate = getISTDate(now);

    const newRecord: ServerAttendanceRecord = {
      id: `att_${Date.now()}`,
      employeeId: employee.id,
      employeeName: employee.name,
      dutyDate,
      inTimestamp: now.toISOString(),
      inTimeFormatted,
      outTimestamp: null,
      outTimeFormatted: null,
      totalMinutes: 0,
      totalHoursFormatted: '-',
      status: 'On Duty',
      post: cleanPost,
      notes: typeof notes === 'string' ? notes.trim().slice(0, 200) : '',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    if (serverSupabase) {
      const { error } = await serverSupabase.from('attendance').insert({
        id: newRecord.id,
        employee_id: newRecord.employeeId,
        employee_name: newRecord.employeeName,
        duty_date: newRecord.dutyDate,
        in_timestamp: newRecord.inTimestamp,
        in_time_formatted: newRecord.inTimeFormatted,
        out_timestamp: null,
        out_time_formatted: null,
        total_minutes: 0,
        total_hours_formatted: '-',
        status: 'On Duty',
        post: newRecord.post,
        notes: newRecord.notes,
      });
      if (error) {
        console.error('Supabase time-in error:', error);
        return res.status(500).json({ error: 'Failed to save Time In to database.' });
      }
    } else {
      const db = readLocalDb();
      db.attendance.unshift(newRecord);
      writeLocalDb(db);
    }

    return res.status(201).json({
      success: true,
      record: newRecord,
      message: `Time In recorded for ${employee.name} at ${inTimeFormatted} (IST)`,
    });
  } catch (err) {
    console.error('POST /api/attendance/time-in error:', err);
    return res.status(500).json({ error: 'Failed to record Time In.' });
  }
});

app.post('/api/attendance/time-out', async (req: Request, res: Response) => {
  try {
    const { employeeId, notes } = req.body || {};
    if (!employeeId || typeof employeeId !== 'string') {
      return res.status(400).json({ error: 'Employee ID is required.' });
    }

    const employees = await getAllEmployees();
    const employee = employees.find((e) => e.id === employeeId);
    if (!employee) {
      return res.status(404).json({ error: 'Guard not found.' });
    }

    const existingRecords = await getAllAttendance();
    const activeRecord = existingRecords.find(
      (r) => r.employeeId === employeeId && r.status === 'On Duty' && !r.outTimestamp
    );

    if (!activeRecord) {
      return res.status(400).json({
        error: `No active relieving entry found for ${employee.name}. Tap Time In first.`,
      });
    }

    const now = new Date();
    const outTimeFormatted = getISTTime(now);
    const duration = calculateDuration(activeRecord.inTimestamp, now.toISOString());

    const updatedNotes =
      typeof notes === 'string' && notes.trim()
        ? activeRecord.notes
          ? `${activeRecord.notes} | ${notes.trim().slice(0, 200)}`
          : notes.trim().slice(0, 200)
        : activeRecord.notes || '';

    const updatedRecord: ServerAttendanceRecord = {
      ...activeRecord,
      outTimestamp: now.toISOString(),
      outTimeFormatted,
      totalMinutes: duration.minutes,
      totalHoursFormatted: duration.formatted,
      status: 'Completed',
      notes: updatedNotes,
      updatedAt: now.toISOString(),
    };

    if (serverSupabase) {
      const { error } = await serverSupabase
        .from('attendance')
        .update({
          out_timestamp: updatedRecord.outTimestamp,
          out_time_formatted: updatedRecord.outTimeFormatted,
          total_minutes: updatedRecord.totalMinutes,
          total_hours_formatted: updatedRecord.totalHoursFormatted,
          status: 'Completed',
          notes: updatedRecord.notes,
          updated_at: updatedRecord.updatedAt,
        })
        .eq('id', activeRecord.id);

      if (error) {
        console.error('Supabase time-out error:', error);
        return res.status(500).json({ error: 'Failed to save Time Out to database.' });
      }
    } else {
      const db = readLocalDb();
      const idx = db.attendance.findIndex((r) => r.id === activeRecord.id);
      if (idx !== -1) {
        db.attendance[idx] = updatedRecord;
        writeLocalDb(db);
      }
    }

    return res.json({
      success: true,
      record: updatedRecord,
      duration,
      message: `Time Out recorded for ${employee.name}! Duration: ${duration.formatted}.`,
    });
  } catch (err) {
    console.error('POST /api/attendance/time-out error:', err);
    return res.status(500).json({ error: 'Failed to record Time Out.' });
  }
});

app.get('/api/stats', async (req: Request, res: Response) => {
  try {
    const employees = await getAllEmployees(true);
    const attendance = await getAllAttendance();
    const todayIST = getISTDate();

    const activeRecords = attendance.filter(
      (r) => r.status === 'On Duty' && !r.outTimestamp
    );
    const todayCompleted = attendance.filter(
      (r) => r.dutyDate === todayIST && r.status === 'Completed'
    );
    const checkedInEmpIds = new Set(
      attendance.filter((r) => r.dutyDate === todayIST).map((r) => r.employeeId)
    );

    const totalDutyMinutesToday = todayCompleted.reduce(
      (acc, r) => acc + (r.totalMinutes || 0),
      0
    );

    const now = Date.now();
    const activeRelievers = activeRecords.map((r) => {
      const elapsedMinutes = Math.floor(
        Math.max(0, now - new Date(r.inTimestamp).getTime()) / (1000 * 60)
      );
      const h = Math.floor(elapsedMinutes / 60);
      const m = elapsedMinutes % 60;
      return {
        recordId: r.id,
        employeeId: r.employeeId,
        employeeName: r.employeeName,
        inTimeFormatted: r.inTimeFormatted,
        inTimestamp: r.inTimestamp,
        dutyDate: r.dutyDate,
        elapsedMinutes,
        elapsedFormatted: h === 0 ? `${m}m` : `${h}h ${m}m`,
      };
    });

    res.json({
      totalRegisteredEmployees: employees.length,
      employeesOnDuty: activeRecords.length,
      completedEntriesToday: todayCompleted.length,
      notCheckedInCount: Math.max(0, employees.length - checkedInEmpIds.size),
      totalDutyHoursToday: parseFloat((totalDutyMinutesToday / 60).toFixed(1)),
      totalDutyMinutesToday,
      activeRelievers,
    });
  } catch (err) {
    console.error('GET /api/stats error:', err);
    res.status(500).json({ error: 'Failed to load stats.' });
  }
});

// ---------------- VITE MIDDLEWARE / STATIC ASSETS ----------------

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    const vitePromise = createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(async (req: Request, res: Response, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist/index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Security Reliever Duty Tracker running at http://0.0.0.0:${PORT} (storage: ${
        serverSupabase ? 'supabase' : 'local'
      })`
    );
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
});

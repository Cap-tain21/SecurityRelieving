/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json());

// Path to persistent data store
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'reliever_db.json');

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

// Predefined 26 Guards / Personnel from Excel Roster (excluding Supervisors and red-highlighted rows)
const ROSTER_VERSION = 2;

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
  attendance: any[];
  adminPasswordHash?: string;
  settings?: {
    customAdminPassword?: string;
  };
}

// Ensure Data Directory Exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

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
  let diffMs = Math.max(0, outTime - inTime);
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

// Database Read & Write Helpers
function readDb(): DatabaseData {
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
        writeDb(parsed);
      }

      return parsed;
    }
  } catch (err) {
    console.error('Error reading database file:', err);
  }

  // Initial seed if file doesn't exist
  const todayIST = getISTDate();
  const initialAttendance = [
    // Seed Sana Bee on duty
    {
      id: 'att_init_01',
      employeeId: 'emp_01',
      employeeName: 'Sana Bee',
      dutyDate: todayIST,
      inTimestamp: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      inTimeFormatted: getISTTime(new Date(Date.now() - 3 * 3600 * 1000)),
      outTimestamp: null,
      outTimeFormatted: null,
      totalMinutes: 0,
      totalHoursFormatted: '-',
      status: 'On Duty',
      post: 'Phase-1 Reception',
      notes: 'Shift started',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    // Seed Dharitri Das completed earlier today
    {
      id: 'att_init_02',
      employeeId: 'emp_02',
      employeeName: 'Dharitri Das',
      dutyDate: todayIST,
      inTimestamp: new Date(Date.now() - 10 * 3600 * 1000).toISOString(),
      inTimeFormatted: getISTTime(new Date(Date.now() - 10 * 3600 * 1000)),
      outTimestamp: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      outTimeFormatted: getISTTime(new Date(Date.now() - 2 * 3600 * 1000)),
      totalMinutes: 480,
      totalHoursFormatted: '8 hrs 0 mins',
      status: 'Completed',
      post: 'Phase-2 Reception',
      notes: 'Duty relieved',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  const initialData: DatabaseData = {
    rosterVersion: ROSTER_VERSION,
    employees: INITIAL_EMPLOYEES,
    attendance: initialAttendance,
  };
  writeDb(initialData);
  return initialData;
}

function writeDb(data: DatabaseData): void {
  try {
    const tempFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempFile, DB_FILE);
  } catch (err) {
    console.error('Error writing to database:', err);
  }
}

// ---------------- REST API ROUTES ----------------

// 1. Health check
app.get('/api/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', serverTime: new Date().toISOString(), istTime: getISTTime(), istDate: getISTDate() });
});

// 2. Employees API
app.get('/api/employees', (req: Request, res: Response) => {
  const db = readDb();
  const onlyActive = req.query.active === 'true';
  const list = onlyActive ? db.employees.filter((e) => e.isActive) : db.employees;
  res.json({ employees: list });
});

app.post('/api/employees', (req: Request, res: Response) => {
  const { name, badgeNumber, department, phone } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Employee name is required.' });
  }

  const cleanName = name.trim();
  const db = readDb();

  // Check duplicate employee entries
  const existing = db.employees.find(
    (e) => e.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (existing) {
    return res.status(400).json({ error: `Employee "${cleanName}" already exists.` });
  }

  const newId = `emp_${Date.now()}`;
  const newEmp = {
    id: newId,
    name: cleanName,
    badgeNumber: badgeNumber ? badgeNumber.trim() : `REL-${String(db.employees.length + 1).padStart(3, '0')}`,
    department: department ? department.trim() : 'Security Reliever',
    phone: phone ? phone.trim() : '',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.employees.push(newEmp);
  writeDb(db);
  return res.status(201).json({ employee: newEmp, message: 'Employee added successfully.' });
});

app.put('/api/employees/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, badgeNumber, department, phone, isActive } = req.body;
  const db = readDb();

  const index = db.employees.findIndex((e) => e.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Employee not found.' });
  }

  // If name changed, check uniqueness
  if (name && name.trim()) {
    const cleanName = name.trim();
    const duplicate = db.employees.find(
      (e) => e.id !== id && e.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      return res.status(400).json({ error: `Another employee with name "${cleanName}" already exists.` });
    }
    db.employees[index].name = cleanName;
  }

  if (badgeNumber !== undefined) db.employees[index].badgeNumber = badgeNumber.trim();
  if (department !== undefined) db.employees[index].department = department.trim();
  if (phone !== undefined) db.employees[index].phone = phone.trim();
  if (isActive !== undefined) db.employees[index].isActive = Boolean(isActive);
  db.employees[index].updatedAt = new Date().toISOString();

  writeDb(db);
  return res.json({ employee: db.employees[index], message: 'Employee updated successfully.' });
});

app.delete('/api/employees/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const db = readDb();
  const index = db.employees.findIndex((e) => e.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Employee not found.' });
  }

  // Soft delete / deactivate rather than breaking attendance foreign keys
  db.employees[index].isActive = false;
  db.employees[index].updatedAt = new Date().toISOString();
  writeDb(db);
  return res.json({ success: true, message: 'Employee deactivated successfully.' });
});

// 3. Attendance API
app.get('/api/attendance', (req: Request, res: Response) => {
  const db = readDb();
  let records = [...db.attendance];

  // Optional filters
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
    const q = (req.query.search as string).toLowerCase();
    records = records.filter((r) => r.employeeName.toLowerCase().includes(q));
  }

  // Sort by newest first
  records.sort((a, b) => new Date(b.inTimestamp).getTime() - new Date(a.inTimestamp).getTime());

  res.json({ attendance: records });
});

// TIME IN Route
app.post('/api/attendance/time-in', (req: Request, res: Response) => {
  const { employeeId, notes, post } = req.body;
  if (!employeeId) {
    return res.status(400).json({ error: 'Employee ID is required.' });
  }

  const db = readDb();
  const employee = db.employees.find((e) => e.id === employeeId);
  if (!employee) {
    return res.status(404).json({ error: 'Employee not found.' });
  }

  if (!employee.isActive) {
    return res.status(400).json({ error: 'This employee is marked inactive/deactivated.' });
  }

  // Rule: Prevent duplicate TIME IN entries while an employee is already on duty
  const activeRecord = db.attendance.find(
    (r) => r.employeeId === employeeId && r.status === 'On Duty' && !r.outTimestamp
  );
  if (activeRecord) {
    return res.status(400).json({
      error: `${employee.name} is ALREADY ON DUTY! Time In recorded at ${activeRecord.inTimeFormatted} on ${activeRecord.dutyDate}. Please Clock Out first.`,
      activeRecord,
    });
  }

  const now = new Date();
  const inTimeFormatted = getISTTime(now);
  const dutyDate = getISTDate(now);

  const newRecord = {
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
    post: post ? post.trim() : 'Phase-1 Reception',
    notes: notes ? notes.trim() : '',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  db.attendance.unshift(newRecord);
  writeDb(db);

  return res.status(201).json({
    success: true,
    record: newRecord,
    message: `Time In successfully recorded for ${employee.name} at ${inTimeFormatted} (IST)`,
  });
});

// TIME OUT Route
app.post('/api/attendance/time-out', (req: Request, res: Response) => {
  const { employeeId, notes } = req.body;
  if (!employeeId) {
    return res.status(400).json({ error: 'Employee ID is required.' });
  }

  const db = readDb();
  const employee = db.employees.find((e) => e.id === employeeId);
  if (!employee) {
    return res.status(404).json({ error: 'Employee not found.' });
  }

  // Rule: Do not allow TIME OUT without an active TIME IN
  const activeRecordIndex = db.attendance.findIndex(
    (r) => r.employeeId === employeeId && r.status === 'On Duty' && !r.outTimestamp
  );

  if (activeRecordIndex === -1) {
    return res.status(400).json({
      error: `No active duty record found for ${employee.name}. An active Time In is required before recording Time Out.`,
    });
  }

  const now = new Date();
  const record = db.attendance[activeRecordIndex];
  const outTimeFormatted = getISTTime(now);
  const duration = calculateDuration(record.inTimestamp, now.toISOString());

  record.outTimestamp = now.toISOString();
  record.outTimeFormatted = outTimeFormatted;
  record.totalMinutes = duration.minutes;
  record.totalHoursFormatted = duration.formatted;
  record.status = 'Completed';
  if (notes) {
    record.notes = record.notes ? `${record.notes} | ${notes.trim()}` : notes.trim();
  }
  record.updatedAt = now.toISOString();

  db.attendance[activeRecordIndex] = record;
  writeDb(db);

  return res.json({
    success: true,
    record,
    duration,
    message: `Time Out recorded for ${employee.name}! Total duty duration: ${duration.formatted}.`,
  });
});

// Admin correction route
app.put('/api/attendance/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const { inTimeFormatted, outTimeFormatted, dutyDate, status, notes, post, correctionNote, inTimestamp, outTimestamp } = req.body;
  const db = readDb();

  const index = db.attendance.findIndex((r) => r.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Attendance record not found.' });
  }

  const record = db.attendance[index];

  if (inTimeFormatted) record.inTimeFormatted = inTimeFormatted;
  if (outTimeFormatted !== undefined) record.outTimeFormatted = outTimeFormatted;
  if (dutyDate) record.dutyDate = dutyDate;
  if (status) record.status = status;
  if (post !== undefined) record.post = post;
  if (notes !== undefined) record.notes = notes;
  if (inTimestamp) record.inTimestamp = inTimestamp;
  if (outTimestamp !== undefined) record.outTimestamp = outTimestamp;

  // Recalculate duration if outTimestamp exists
  if (record.inTimestamp && record.outTimestamp) {
    const dur = calculateDuration(record.inTimestamp, record.outTimestamp);
    record.totalMinutes = dur.minutes;
    record.totalHoursFormatted = dur.formatted;
    if (record.status === 'On Duty') {
      record.status = 'Completed';
    }
  } else if (!record.outTimestamp) {
    record.totalMinutes = 0;
    record.totalHoursFormatted = '-';
  }

  record.correctedByAdmin = true;
  record.correctionNote = correctionNote || 'Corrected by supervisor/admin';
  record.updatedAt = new Date().toISOString();

  db.attendance[index] = record;
  writeDb(db);

  return res.json({ record, message: 'Attendance record corrected successfully.' });
});

// Admin delete record route
app.delete('/api/attendance/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const db = readDb();

  const initialLen = db.attendance.length;
  db.attendance = db.attendance.filter((r) => r.id !== id);

  if (db.attendance.length === initialLen) {
    return res.status(404).json({ error: 'Attendance record not found.' });
  }

  writeDb(db);
  return res.json({ success: true, message: 'Record deleted successfully.' });
});

// 4. Dashboard Statistics
app.get('/api/stats', (req: Request, res: Response) => {
  const db = readDb();
  const todayIST = getISTDate();

  const totalRegisteredEmployees = db.employees.filter((e) => e.isActive).length;

  const activeRecords = db.attendance.filter(
    (r) => r.status === 'On Duty' && !r.outTimestamp
  );
  const employeesOnDuty = activeRecords.length;

  const todayCompleted = db.attendance.filter(
    (r) => r.dutyDate === todayIST && r.status === 'Completed'
  );
  const completedEntriesToday = todayCompleted.length;

  // Employees who checked in today (either on duty or completed)
  const checkedInEmpIds = new Set(
    db.attendance
      .filter((r) => r.dutyDate === todayIST)
      .map((r) => r.employeeId)
  );

  const notCheckedInCount = Math.max(0, totalRegisteredEmployees - checkedInEmpIds.size);

  // Total duty hours today in minutes
  const totalDutyMinutesToday = todayCompleted.reduce((acc, r) => acc + (r.totalMinutes || 0), 0);
  const totalDutyHoursToday = parseFloat((totalDutyMinutesToday / 60).toFixed(1));

  // Active relievers list with live calculated elapsed time
  const now = Date.now();
  const activeRelievers = activeRecords.map((r) => {
    const elapsedMs = Math.max(0, now - new Date(r.inTimestamp).getTime());
    const elapsedMinutes = Math.floor(elapsedMs / (1000 * 60));
    const h = Math.floor(elapsedMinutes / 60);
    const m = elapsedMinutes % 60;
    const elapsedFormatted = `${h}h ${m}m on duty`;

    return {
      recordId: r.id,
      employeeId: r.employeeId,
      employeeName: r.employeeName,
      inTimeFormatted: r.inTimeFormatted,
      inTimestamp: r.inTimestamp,
      dutyDate: r.dutyDate,
      elapsedMinutes,
      elapsedFormatted,
    };
  });

  res.json({
    totalRegisteredEmployees,
    employeesOnDuty,
    completedEntriesToday,
    notCheckedInCount,
    totalDutyHoursToday,
    totalDutyMinutesToday,
    activeRelievers,
  });
});

// ---------------- VITE MIDDLEWARE / STATIC ASSETS ----------------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vitePromise = createViteServer({
      server: { middlewareMode: true },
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Security Reliever Duty Tracker server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
});


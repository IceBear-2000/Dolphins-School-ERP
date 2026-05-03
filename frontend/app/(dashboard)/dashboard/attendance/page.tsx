'use client';

import { useEffect, useState, useMemo } from 'react';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import {
  Calendar, Users, AlertCircle, Save,
  Loader2, BarChart3, Printer, CalendarX,
  Trash2, Pencil, X, Plus,
  Search, Filter, ChevronLeft, ChevronRight, RotateCcw, Info
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ClassItem   { id: number; name: string; display_order: number; }
interface SectionItem { id: number; name: string; class_id: number; }

interface StudentRow {
  id:                 number;
  first_name:         string;
  last_name:          string;
  enrollment_no:      string;
  photo:              string | null;
  roll_no:            string | null;
  attendance_status:  string | null;
  attendance_remarks: string | null;
  attendance_id:      number | null;
}

interface AttRecord { status: string; remarks: string; }

interface HolidayItem {
  id:            number;
  date:          string;
  name:          string;
  type:          string;
  academic_year: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_CFG = {
  present: { label: 'P',  title: 'Present', btnOn: 'bg-green-500  text-white ring-2 ring-green-400  ring-offset-1', btnOff: 'bg-green-50  dark:bg-green-900/30  text-green-700  dark:text-green-400'  },
  absent:  { label: 'A',  title: 'Absent',  btnOn: 'bg-red-500    text-white ring-2 ring-red-400    ring-offset-1', btnOff: 'bg-red-50    dark:bg-red-900/30    text-red-700    dark:text-red-400'    },
  late:    { label: 'L',  title: 'Late',    btnOn: 'bg-yellow-500 text-white ring-2 ring-yellow-400 ring-offset-1', btnOff: 'bg-yellow-50 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400'  },
  leave:   { label: 'LV', title: 'Leave',   btnOn: 'bg-blue-500   text-white ring-2 ring-blue-400   ring-offset-1', btnOff: 'bg-blue-50   dark:bg-blue-900/30   text-blue-700   dark:text-blue-400'   },
} as const;

type StatusKey = keyof typeof STATUS_CFG;

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];
const MONTH_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const CAL_YEARS = Array.from({ length: 5 }, (_, i) => String(new Date().getFullYear() - 2 + i));

function currentAcYear() {
  const now = new Date();
  const sy  = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${sy}-${String(sy + 1).slice(2)}`;
}
const AC_YEARS = Array.from({ length: 6 }, (_, i) => {
  const sy = 2022 + i;
  return `${sy}-${String(sy + 1).slice(2)}`;
});

const DAY_COLORS: Record<string, string> = {
  present: 'bg-green-400  text-white',
  absent:  'bg-red-400    text-white',
  late:    'bg-yellow-400 text-white',
  leave:   'bg-blue-400   text-white',
};
const ROW_TINT: Record<string, string> = {
  present: 'bg-green-50/40  dark:bg-green-900/10',
  absent:  'bg-red-50/40    dark:bg-red-900/10',
  late:    'bg-yellow-50/40 dark:bg-yellow-900/10',
  leave:   'bg-blue-50/40   dark:bg-blue-900/10',
};
const STATUS_BADGE: Record<string, string> = {
  present: 'bg-green-100  dark:bg-green-900/40  text-green-700  dark:text-green-400',
  absent:  'bg-red-100    dark:bg-red-900/40    text-red-700    dark:text-red-400',
  late:    'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-400',
  leave:   'bg-blue-100   dark:bg-blue-900/40   text-blue-700   dark:text-blue-400',
};
const PRINT_STATUS_COLOR: Record<string, string> = {
  present: '#059669', absent: '#dc2626', late: '#d97706', leave: '#2563eb',
};

const HOLIDAY_BG: Record<string, string> = {
  holiday:  'bg-red-500 text-white',
  half_day: 'bg-orange-400 text-white',
  event:    'bg-purple-500 text-white',
  exam:     'bg-blue-500 text-white',
  other:    'bg-gray-500 text-white',
};
const HOLIDAY_BADGE: Record<string, string> = {
  holiday:  'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-400',
  half_day: 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-400',
  event:    'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-400',
  exam:     'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400',
  other:    'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400',
};
const HOLIDAY_TYPE_LABELS: Record<string, string> = {
  holiday: 'Holiday', half_day: 'Half Day', event: 'Event', exam: 'Exam', other: 'Other',
};
const WEEKLY_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const INDIAN_HOLIDAYS_DATA: Record<string, Array<{ date: string; name: string; type: string }>> = {
  '2024-25': [
    { date: '2024-04-14', name: 'Dr. Ambedkar Jayanti', type: 'holiday' },
    { date: '2024-04-21', name: 'Eid ul-Fitr', type: 'holiday' },
    { date: '2024-05-23', name: 'Buddha Purnima', type: 'holiday' },
    { date: '2024-08-15', name: 'Independence Day', type: 'holiday' },
    { date: '2024-08-26', name: 'Janmashtami', type: 'holiday' },
    { date: '2024-10-02', name: 'Gandhi Jayanti', type: 'holiday' },
    { date: '2024-10-12', name: 'Dussehra', type: 'holiday' },
    { date: '2024-11-01', name: 'Diwali', type: 'holiday' },
    { date: '2024-11-15', name: 'Guru Nanak Jayanti', type: 'holiday' },
    { date: '2024-12-25', name: 'Christmas', type: 'holiday' },
    { date: '2025-01-14', name: 'Makar Sankranti', type: 'holiday' },
    { date: '2025-01-26', name: 'Republic Day', type: 'holiday' },
    { date: '2025-03-14', name: 'Holi', type: 'holiday' },
    { date: '2025-03-30', name: 'Ram Navami', type: 'holiday' },
  ],
  '2025-26': [
    { date: '2025-04-10', name: 'Eid ul-Fitr', type: 'holiday' },
    { date: '2025-04-14', name: 'Dr. Ambedkar Jayanti', type: 'holiday' },
    { date: '2025-04-18', name: 'Good Friday', type: 'holiday' },
    { date: '2025-05-12', name: 'Buddha Purnima', type: 'holiday' },
    { date: '2025-08-15', name: 'Independence Day', type: 'holiday' },
    { date: '2025-08-16', name: 'Janmashtami', type: 'holiday' },
    { date: '2025-10-02', name: 'Gandhi Jayanti / Dussehra', type: 'holiday' },
    { date: '2025-10-20', name: 'Diwali', type: 'holiday' },
    { date: '2025-11-05', name: 'Guru Nanak Jayanti', type: 'holiday' },
    { date: '2025-12-25', name: 'Christmas', type: 'holiday' },
    { date: '2026-01-14', name: 'Makar Sankranti', type: 'holiday' },
    { date: '2026-01-26', name: 'Republic Day', type: 'holiday' },
    { date: '2026-03-20', name: 'Holi', type: 'holiday' },
  ],
  '2026-27': [
    { date: '2026-04-03', name: 'Good Friday', type: 'holiday' },
    { date: '2026-04-14', name: 'Dr. Ambedkar Jayanti', type: 'holiday' },
    { date: '2026-05-31', name: 'Buddha Purnima', type: 'holiday' },
    { date: '2026-08-15', name: 'Independence Day', type: 'holiday' },
    { date: '2026-08-25', name: 'Eid ul-Adha', type: 'holiday' },
    { date: '2026-09-02', name: 'Janmashtami', type: 'holiday' },
    { date: '2026-10-02', name: 'Gandhi Jayanti', type: 'holiday' },
    { date: '2026-10-20', name: 'Dussehra', type: 'holiday' },
    { date: '2026-11-08', name: 'Diwali', type: 'holiday' },
    { date: '2026-11-24', name: 'Guru Nanak Jayanti', type: 'holiday' },
    { date: '2026-12-25', name: 'Christmas', type: 'holiday' },
    { date: '2027-01-14', name: 'Makar Sankranti', type: 'holiday' },
    { date: '2027-01-26', name: 'Republic Day', type: 'holiday' },
    { date: '2027-03-02', name: 'Holi', type: 'holiday' },
    { date: '2027-03-19', name: 'Ram Navami', type: 'holiday' },
  ],
};

const SEL = 'px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-200 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed';
const LBL = 'block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 uppercase tracking-wide';

const formatDate = (date: string | Date) => {
  const d = typeof date === 'string' && !date.includes('T') ? new Date(date + 'T12:00:00') : new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function today() { return formatDate(new Date()); }
function fmtDate(ds: string) { return new Date(ds + 'T12:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
function fmtDay(ds: string)  { return new Date(ds + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short' }); }
function nowLabel() { return new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }

function getAcYearMonths(acYear: string): { year: number; month: number }[] {
  const sy = parseInt(acYear.split('-')[0]);
  const r  = [];
  for (let m = 3; m <= 11; m++) r.push({ year: sy,     month: m });
  for (let m = 0; m <= 2;  m++) r.push({ year: sy + 1, month: m });
  return r;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function Avatar({ photo, first, last }: { photo?: string | null; first: string; last?: string }) {
  const initials = `${first?.[0] || ''}${last?.[0] || ''}`.toUpperCase() || '?';
  const palette  = ['#4f46e5','#7c3aed','#0891b2','#059669','#d97706','#dc2626'];
  const bg       = palette[(first?.charCodeAt(0) || 0) % palette.length];
  if (photo) return <img src={photo} alt={first} className="h-8 w-8 rounded-full object-cover flex-shrink-0" />;
  return (
    <div className="h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold" style={{ background: bg }}>
      {initials}
    </div>
  );
}

function ViewToggle({ value, onChange }: { value: 'monthly' | 'full'; onChange: (v: 'monthly' | 'full') => void }) {
  return (
    <div className="flex items-center bg-gray-100 dark:bg-gray-800 rounded-xl p-1 gap-0.5">
      {(['monthly', 'full'] as const).map(v => (
        <button key={v} onClick={() => onChange(v)}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
            value === v
              ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
          }`}
        >
          {v === 'monthly' ? 'Monthly' : 'Full Session'}
        </button>
      ))}
    </div>
  );
}

function SummaryCard({ s }: { s: { total: number; present: number; absent: number; late: number; leave: number; pct: string } }) {
  const pct = parseFloat(s.pct);
  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-4">
      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Summary</h3>
      <div className="space-y-3">
        {([
          { label: 'Total Days', value: s.total,   color: '#4f46e5' },
          { label: 'Present',    value: s.present, color: '#059669' },
          { label: 'Absent',     value: s.absent,  color: '#dc2626' },
          { label: 'Late',       value: s.late,    color: '#d97706' },
          { label: 'Leave',      value: s.leave,   color: '#2563eb' },
        ] as const).map(({ label, value, color }) => (
          <div key={label} className="flex items-center justify-between">
            <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
            <span className="text-sm font-bold" style={{ color }}>{value}</span>
          </div>
        ))}
        <div className="pt-3 border-t border-gray-100 dark:border-gray-700">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">Attendance %</span>
            <span className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{s.pct}%</span>
          </div>
          <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2">
            <div className={`h-2 rounded-full ${pct >= 75 ? 'bg-green-500' : pct >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`}
              style={{ width: `${Math.min(pct, 100)}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}

function MonthCalendar({ year, month, holidayMap, weeklyOff, todayStr, onDateClick }: {
  year: number; month: number;
  holidayMap: Record<string, HolidayItem>;
  weeklyOff: number[]; todayStr: string;
  onDateClick: (date: string) => void;
}) {
  const dim = new Date(year, month + 1, 0).getDate();
  const fd  = new Date(year, month, 1).getDay();
  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 p-3">
      <p className="text-xs font-semibold text-center text-gray-700 dark:text-gray-300 mb-2">
        {MONTH_SHORT[month]} {year}
      </p>
      <div className="grid grid-cols-7 mb-0.5">
        {['S','M','T','W','T','F','S'].map((d, i) => (
          <div key={i} className="text-center text-[9px] font-bold text-gray-400 py-0.5">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {Array.from({ length: fd }).map((_, i) => <div key={`e${i}`} />)}
        {Array.from({ length: dim }, (_, i) => i + 1).map(d => {
          const ds  = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const hol = holidayMap[ds];
          const dow = new Date(year, month, d).getDay();
          const isOff    = weeklyOff.includes(dow);
          const isToday  = ds === todayStr;
          const isFuture = ds > todayStr;

          let cell = 'h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-medium transition-colors ';
          if (hol) {
            cell += HOLIDAY_BG[hol.type] || HOLIDAY_BG.holiday;
          } else if (isOff) {
            cell += 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500';
          } else if (isFuture) {
            cell += 'text-gray-400 dark:text-gray-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 cursor-pointer';
          } else {
            cell += 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-800/30 cursor-pointer';
          }
          if (isToday) cell += ' ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-gray-900';

          return (
            <div key={d} className="flex items-center justify-center p-0.5">
              <button
                className={cell}
                title={hol ? `${hol.name} (${HOLIDAY_TYPE_LABELS[hol.type] || hol.type})` : isOff ? 'Weekly Off' : ds}
                onClick={() => onDateClick(ds)}
              >
                {d}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const PT  = { border: '1px solid #d1d5db', padding: '5px 8px' } as const;
const PTH = { ...PT, background: '#f3f4f6', fontWeight: 600 }   as const;

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AttendancePage() {
  const [user, setUser] = useState<any>(null);
  const [tab,  setTab]  = useState<0 | 1 | 2 | 3>(0);

  const [classes,  setClasses]  = useState<ClassItem[]>([]);
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [selClass, setSelClass] = useState('');
  const [selSec,   setSelSec]   = useState('');

  // TAB 0
  const [date,          setDate]          = useState(today());
  const [students,      setStudents]      = useState<StudentRow[]>([]);
  const [attendance,    setAttendance]    = useState<Record<number, AttRecord>>({});
  const [loading,       setLoading]       = useState(false);
  const [saving,        setSaving]        = useState(false);
  const [loaded,        setLoaded]        = useState(false);
  const [alreadyMarked, setAlreadyMarked] = useState(false);

  // TAB 1
  const [rptView,      setRptView]      = useState<'monthly' | 'full'>('monthly');
  const [rptStudentId, setRptStudentId] = useState('');
  const [rptMonth,     setRptMonth]     = useState(String(new Date().getMonth() + 1).padStart(2, '0'));
  const [rptYear,      setRptYear]      = useState(String(new Date().getFullYear()));
  const [rptAcYear,    setRptAcYear]    = useState(currentAcYear());
  const [rptData,      setRptData]      = useState<any[]>([]);
  const [rptLoading,   setRptLoading]   = useState(false);

  // TAB 2
  const [sumView,    setSumView]    = useState<'monthly' | 'full'>('monthly');
  const [sumMonth,   setSumMonth]   = useState(String(new Date().getMonth() + 1).padStart(2, '0'));
  const [sumYear,    setSumYear]    = useState(String(new Date().getFullYear()));
  const [sumAcYear,  setSumAcYear]  = useState(currentAcYear());
  const [sumData,    setSumData]    = useState<any[]>([]);
  const [sumLoading, setSumLoading] = useState(false);

  // TAB 3 — Holiday Calendar
  const [holAcYear,     setHolAcYear]     = useState(currentAcYear());
  const [holidays,      setHolidays]      = useState<HolidayItem[]>([]);
  const [holLoading,    setHolLoading]    = useState(false);
  const [extraWeeklyOff, setExtraWeeklyOff] = useState<number | null>(null); // Sunday(0) is fixed
  const [holFilterMonth, setHolFilterMonth] = useState('all');
  const [holFilterType,  setHolFilterType]  = useState('all');
  const [holSearch,      setHolSearch]      = useState('');
  const [holPage,        setHolPage]        = useState(1);
  
  const [showAddModal,  setShowAddModal]  = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [editHol,       setEditHol]       = useState<HolidayItem | null>(null);
  
  const [modalMode,     setModalMode]     = useState<'single' | 'range'>('single');
  const [modalDate,     setModalDate]     = useState('');
  const [modalToDate,   setModalToDate]   = useState('');
  const [modalName,     setModalName]     = useState('');
  const [modalType,     setModalType]     = useState('holiday');
  const [excludeSun,    setExcludeSun]    = useState(true);
  
  const [modalSaving,   setModalSaving]   = useState(false);
  const [selectedBulk,  setSelectedBulk]  = useState<Set<number>>(new Set());

  // Print
  const [printMode, setPrintMode] = useState<'summary' | 'report' | null>(null);

  // ── Init ───────────────────────────────────────────────────────────────────
  useEffect(() => {
    const u = getUser();
    setUser(u);
    api.get('/classes').then(r => {
      const all = r.data.classes || [];
      const unique = all.filter((cls: any, idx: number, self: any[]) =>
        idx === self.findIndex((c: any) => c.id === cls.id)
      );
      setClasses(unique);
    }).catch(() => {});
    if (u?.school_id) {
      const stored = localStorage.getItem(`weekly_off_${u.school_id}`);
      if (stored !== null && stored !== 'null') { setExtraWeeklyOff(parseInt(stored)); }
    }
  }, []);

  useEffect(() => {
    if (!selClass) { setSections([]); setSelSec(''); setStudents([]); setLoaded(false); return; }
    api.get('/classes/sections', { params: { class_id: selClass } })
      .then(r => setSections(r.data.sections || []))
      .catch(() => setSections([]));
    setSelSec(''); setStudents([]); setLoaded(false);
  }, [selClass]);

  useEffect(() => {
    if (tab === 3) fetchHolidays();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, holAcYear]);

  // ── TAB 0 ──────────────────────────────────────────────────────────────────

  const loadStudents = async () => {
    if (!selClass || !date) { toast.error('Select class and date'); return; }
    setLoading(true); setLoaded(false);
    try {
      const res  = await api.get('/attendance', {
        params: {
          class_id: selClass,
          section_id: selSec || undefined,
          date,
          school_id: user?.school_id || 1
        }
      });
      const rows: StudentRow[] = res.data.students || [];
      setStudents(rows);
      const map: Record<number, AttRecord> = {};
      rows.forEach(s => { map[s.id] = { status: s.attendance_status || '', remarks: s.attendance_remarks || '' }; });
      setAttendance(map);
      setAlreadyMarked(rows.some(s => s.attendance_status !== null));
      setLoaded(true);
    } catch { toast.error('Failed to load students'); }
    finally  { setLoading(false); }
  };

  const setStatus  = (id: number, status: string) => setAttendance(p => ({ ...p, [id]: { ...p[id], status } }));
  const setRemarks = (id: number, remarks: string) => setAttendance(p => ({ ...p, [id]: { ...p[id], remarks } }));
  const markAll    = (s: StatusKey) => setAttendance(p => Object.fromEntries(students.map(st => [st.id, { status: s, remarks: p[st.id]?.remarks || '' }])));
  const clearAll   = () => setAttendance(Object.fromEntries(students.map(s => [s.id, { status: '', remarks: '' }])));

  const stats = {
    total:    students.length,
    present:  Object.values(attendance).filter(a => a.status === 'present').length,
    absent:   Object.values(attendance).filter(a => a.status === 'absent').length,
    late:     Object.values(attendance).filter(a => a.status === 'late').length,
    leave:    Object.values(attendance).filter(a => a.status === 'leave').length,
    unmarked: Object.values(attendance).filter(a => !a.status).length,
  };

  const saveAttendance = async () => {
    const marked = Object.entries(attendance).filter(([, v]) => v.status);
    if (marked.length === 0) { toast.error('Mark at least one student'); return; }
    setSaving(true);
    try {
      await api.post('/attendance/mark', {
        class_id:        parseInt(selClass),
        section_id:      selSec ? parseInt(selSec) : null,
        date, // Already a string
        school_id:       user?.school_id,
        attendance_data: marked.map(([sid, v]) => ({ student_id: parseInt(sid), status: v.status, remarks: v.remarks || null })),
      });
      toast.success(`Attendance saved for ${marked.length} students!`);
      setAlreadyMarked(true);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save attendance');
    } finally { setSaving(false); }
  };

  // ── TAB 1 ──────────────────────────────────────────────────────────────────

  const loadReport = async () => {
    if (!rptStudentId) { toast.error('Select a student'); return; }
    setRptLoading(true);
    try {
      const params: Record<string, any> = rptView === 'full'
        ? { view: 'full', academic_year: rptAcYear, year: rptAcYear.split('-')[0] }
        : { month: rptMonth, year: rptYear };
      const res = await api.get(`/attendance/student/${rptStudentId}`, { params });
      setRptData(res.data.attendance || []);
    } catch { toast.error('Failed to load report'); }
    finally  { setRptLoading(false); }
  };

  const rptSummary = {
    total:   rptData.length,
    present: rptData.filter(r => r.status === 'present').length,
    absent:  rptData.filter(r => r.status === 'absent').length,
    late:    rptData.filter(r => r.status === 'late').length,
    leave:   rptData.filter(r => r.status === 'leave').length,
    pct:     rptData.length > 0
      ? ((rptData.filter(r => r.status === 'present' || r.status === 'late').length / rptData.length) * 100).toFixed(1)
      : '0',
  };

  const buildCalendar = () => {
    const yr = parseInt(rptYear), mo = parseInt(rptMonth);
    const dim = new Date(yr, mo, 0).getDate();
    const fd  = new Date(yr, mo - 1, 1).getDay();
    const map: Record<string, string> = {};
    rptData.forEach(r => { map[(r.date as string).split('T')[0]] = r.status; });
    return { dim, fd, map };
  };

  // ── TAB 2 ──────────────────────────────────────────────────────────────────

  const loadSummary = async () => {
    if (!selClass) { toast.error('Select a class'); return; }
    setSumLoading(true);
    try {
      const acStart = sumAcYear.split('-')[0];
      const params: Record<string, any> = {
        class_id: selClass,
        ...(selSec && { section_id: selSec }),
        ...(sumView === 'full'
          ? { view: 'full', month: 'all', year: acStart, academic_year: sumAcYear }
          : { month: sumMonth, year: sumYear }),
      };
      const res = await api.get('/attendance/summary', { params });
      setSumData(res.data.summary || []);
    } catch { toast.error('Failed to load summary'); }
    finally  { setSumLoading(false); }
  };

  // ── TAB 3 ──────────────────────────────────────────────────────────────────

  const fetchHolidays = async () => {
    setHolLoading(true);
    try {
      const res = await api.get('/attendance/holidays', {
        params: {
          academic_year: holAcYear,
          school_id: user?.school_id || 1
        }
      });
      setHolidays(res.data.holidays || []);
    } catch { toast.error('Failed to load holidays'); }
    finally { setHolLoading(false); }
  };

  const openDateModal = (ds: string) => {
    const existing = holidayMap[ds];
    setModalMode('single');
    if (existing) {
      setEditHol(existing);
      setModalDate(ds);
      setModalName(existing.name);
      setModalType(existing.type);
    } else {
      setEditHol(null);
      setModalDate(ds);
      setModalName('');
      setModalType('holiday');
    }
    setShowAddModal(true);
  };

  const openBlankModal = () => {
    setEditHol(null);
    setModalMode('single');
    setModalDate('');
    setModalToDate('');
    setModalName('');
    setModalType('holiday');
    setExcludeSun(true);
    setShowAddModal(true);
  };

  const saveHolidayModal = async () => {
    if (modalMode === 'single') {
      if (!modalDate || !modalName.trim()) { toast.error('Date and name are required'); return; }
      setModalSaving(true);
      try {
        await api.post('/attendance/holidays', {
          date: modalDate, name: modalName.trim(), type: modalType,
          academic_year: holAcYear, school_id: user?.school_id || 1,
        });
        toast.success(editHol ? 'Holiday updated!' : 'Holiday added!');
        setShowAddModal(false);
        await fetchHolidays();
      } catch { toast.error('Failed to save holiday'); }
      finally { setModalSaving(false); }
    } else {
      // RANGE MODE
      if (!modalDate || !modalToDate || !modalName.trim()) { toast.error('Dates and name are required'); return; }
      if (modalToDate < modalDate) { toast.error('To Date must be after From Date'); return; }
      
      setModalSaving(true);
      try {
        const dates: any[] = [];
        let curr = new Date(modalDate + 'T12:00:00');
        const end = new Date(modalToDate + 'T12:00:00');
        
        while (curr <= end) {
          const ds = curr.toISOString().split('T')[0];
          if (!(excludeSun && curr.getDay() === 0)) {
            dates.push({ date: ds, name: modalName.trim(), type: modalType });
          }
          curr.setDate(curr.getDate() + 1);
        }
        
        if (dates.length === 0) { toast.error('No dates to add (all skipped)'); setModalSaving(false); return; }
        
        await api.post('/attendance/holidays/bulk', {
          holidays: dates, academic_year: holAcYear, school_id: user?.school_id || 1,
        });
        toast.success(`${dates.length} holidays added!`);
        setShowAddModal(false);
        await fetchHolidays();
      } catch { toast.error('Failed to add range'); }
      finally { setModalSaving(false); }
    }
  };

  const handleDeleteHoliday = async (id: number) => {
    if (!confirm('Delete this holiday?')) return;
    try {
      await api.delete(`/attendance/holidays/${id}`);
      toast.success('Holiday deleted!');
      setShowAddModal(false);
      await fetchHolidays();
    } catch { toast.error('Failed to delete'); }
  };

  const handleBulkAdd = async () => {
    if (selectedBulk.size === 0) return;
    setModalSaving(true);
    try {
      const toAdd = [...selectedBulk].map(i => bulkList[i]);
      await api.post('/attendance/holidays/bulk', {
        holidays: toAdd, academic_year: holAcYear, school_id: user?.school_id || 1,
      });
      toast.success(`${selectedBulk.size} holidays added!`);
      setShowBulkModal(false);
      setSelectedBulk(new Set());
      await fetchHolidays();
    } catch { toast.error('Failed to add holidays'); }
    finally { setModalSaving(false); }
  };

  // ── Print ──────────────────────────────────────────────────────────────────

  const triggerPrint = (mode: 'summary' | 'report') => {
    setPrintMode(mode);
    setTimeout(() => { window.print(); setPrintMode(null); }, 200);
  };

  // ── Computed ───────────────────────────────────────────────────────────────

  const selectedClass   = classes.find(c => String(c.id) === selClass);
  const selectedSection = sections.find(s => String(s.id) === selSec);
  const selectedStudent = students.find(s => String(s.id) === rptStudentId);

  const sumPeriodLabel = sumView === 'full' ? `Academic Year ${sumAcYear}` : `${MONTHS[parseInt(sumMonth) - 1]} ${sumYear}`;
  const rptPeriodLabel = rptView === 'full' ? `Academic Year ${rptAcYear}` : `${MONTHS[parseInt(rptMonth) - 1]} ${rptYear}`;
  const sortedRptData  = [...rptData].sort((a, b) => a.date.localeCompare(b.date));

  const holidayMap: Record<string, HolidayItem> = {};
  holidays.forEach(h => { holidayMap[(h.date as string).split('T')[0]] = h; });

  const acYearMonths   = getAcYearMonths(holAcYear);
  const bulkList       = INDIAN_HOLIDAYS_DATA[holAcYear] || [];
  
  const canMarkAtt     = can('attendance', 'create');
  const canAddHol      = can('holidays', 'create');
  const canEditHol     = can('holidays', 'edit');
  const canDeleteHol   = can('holidays', 'delete');
  
  const todayStr       = today();
  const sortedHolidays = [...holidays].sort((a, b) => (a.date as string).localeCompare(b.date as string));

  const sessionStats = useMemo(() => {
    const months = getAcYearMonths(holAcYear);
    let totalDays = 0;
    let sundays = 0;
    let otherOff = 0;
    const monthCounts: Record<string, number> = {};

    months.forEach(({ year, month }) => {
      const dim = new Date(year, month + 1, 0).getDate();
      totalDays += dim;
      for (let d = 1; d <= dim; d++) {
        const dow = new Date(year, month, d).getDay();
        if (dow === 0) sundays++;
        else if (extraWeeklyOff !== null && dow === extraWeeklyOff) otherOff++;
      }
      const mKey = `${year}-${String(month + 1).padStart(2, '0')}`;
      monthCounts[mKey] = holidays.filter(h => h.date.startsWith(mKey)).length;
    });

    const holidayDates = new Set(holidays.map(h => h.date.split('T')[0]));
    const nonWorkingHolidays = [...holidayDates].filter(ds => {
      const d = new Date(ds + 'T12:00:00');
      const dow = d.getDay();
      return dow !== 0 && (extraWeeklyOff === null || dow !== extraWeeklyOff);
    }).length;

    const eventExams = holidays.filter(h => h.type === 'event' || h.type === 'exam').length;
    const workingDays = totalDays - sundays - otherOff - nonWorkingHolidays;

    return {
      totalDays,
      sundays,
      otherOff,
      nonWorkingHolidays,
      workingDays,
      eventExams,
      actualHolidays: holidays.length,
      monthCounts,
      months
    };
  }, [holAcYear, holidays, extraWeeklyOff]);

  const filteredHolidays = useMemo(() => {
    return sortedHolidays.filter(h => {
      const d = new Date(h.date + 'T12:00:00');
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const matchMonth = holFilterMonth === 'all' || m === holFilterMonth;
      const matchType = holFilterType === 'all' || h.type === holFilterType;
      const matchSearch = !holSearch || h.name.toLowerCase().includes(holSearch.toLowerCase());
      return matchMonth && matchType && matchSearch;
    });
  }, [sortedHolidays, holFilterMonth, holFilterType, holSearch]);

  const paginatedHolidays = filteredHolidays.slice((holPage - 1) * 20, holPage * 20);
  const totalPages = Math.ceil(filteredHolidays.length / 20);

  const uniqueClasses  = classes.filter((cls, idx, self) => idx === self.findIndex(c => c.id === cls.id));
  const weeklyOffDays  = extraWeeklyOff !== null ? [0, extraWeeklyOff] : [0];
  
  // Preview for range
  let rangePreview = '';
  if (modalMode === 'range' && modalDate && modalToDate) {
    let count = 0;
    let curr = new Date(modalDate + 'T12:00:00');
    const end = new Date(modalToDate + 'T12:00:00');
    while (curr <= end) {
      if (!(excludeSun && curr.getDay() === 0)) count++;
      curr.setDate(curr.getDate() + 1);
    }
    rangePreview = `Will add ${count} holidays`;
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      <Toaster position="top-right" />

      <style>{`
        .print-content { display: none; }
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          body * { visibility: hidden; }
          .print-content {
            display: block !important; visibility: visible !important;
            position: fixed !important; top: 0 !important; left: 0 !important;
            width: 100% !important; background: white !important;
            padding: 24px !important; z-index: 99999 !important;
          }
          .print-content * { visibility: visible !important; }
          .print-content table { border-collapse: collapse; width: 100%; }
          .print-content th, .print-content td { border: 1px solid #d1d5db; padding: 5px 8px; font-size: 11px; }
          .print-content th { background: #f3f4f6; font-weight: 600; }
        }
      `}</style>

      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Attendance</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Mark and manage daily student attendance</p>
      </div>

      {/* Tab bar */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-1.5 no-print">
        <div className="flex gap-1">
          {([
            { label: 'Mark Attendance',  icon: Users      },
            { label: 'View Report',      icon: Calendar   },
            { label: 'Class Summary',    icon: BarChart3  },
            { label: 'Holiday Calendar', icon: CalendarX  },
          ] as const).map(({ label, icon: Icon }, i) => (
            <button key={i} onClick={() => setTab(i as 0 | 1 | 2 | 3)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-sm font-medium transition-all ${
                tab === i ? 'text-white shadow-sm' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
              }`}
              style={tab === i ? { background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' } : {}}
            >
              <Icon className="h-3.5 w-3.5 flex-shrink-0" />
              <span className="hidden sm:inline truncate">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ════════════ TAB 0 — MARK ATTENDANCE ════════════ */}
      {tab === 0 && (
        <div className="space-y-4 no-print">
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className={LBL}>Date</label>
                <input type="date" value={date}
                  onChange={e => { setDate(e.target.value); setLoaded(false); setStudents([]); }}
                  className={SEL}
                />
              </div>
              <div>
                <label className={LBL}>Class</label>
                <select value={selClass} onChange={e => setSelClass(e.target.value)} className={SEL}>
                  <option value="">Select class</option>
                  {uniqueClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className={LBL}>Section</label>
                <select value={selSec}
                  onChange={e => { setSelSec(e.target.value); setLoaded(false); setStudents([]); }}
                  disabled={!selClass || sections.length === 0} className={SEL}
                >
                  <option value="">All sections</option>
                  {sections.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <button onClick={loadStudents} disabled={!selClass || loading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50 hover:opacity-90 transition-all"
                style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />}
                Load Students
              </button>
            </div>
          </div>

          {loaded && alreadyMarked && (
            <div className="flex items-center gap-2.5 px-4 py-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl text-sm text-amber-800 dark:text-amber-300">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              Attendance already marked for this date — you can still edit and re-save.
            </div>
          )}

          {loaded && students.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
              {([
                { label: 'Total',    value: stats.total,    color: '#4f46e5' },
                { label: 'Present',  value: stats.present,  color: '#059669' },
                { label: 'Absent',   value: stats.absent,   color: '#dc2626' },
                { label: 'Late',     value: stats.late,     color: '#d97706' },
                { label: 'Leave',    value: stats.leave,    color: '#2563eb' },
                { label: 'Unmarked', value: stats.unmarked, color: '#6b7280' },
              ] as const).map(({ label, value, color }) => (
                <div key={label} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 px-3 py-2.5 text-center">
                  <p className="text-xl font-bold" style={{ color }}>{value}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{label}</p>
                </div>
              ))}
            </div>
          )}

          {loaded && students.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button onClick={() => markAll('present')} className="px-4 py-2 rounded-xl text-sm font-medium bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-700 hover:bg-green-100 transition-colors">Mark All Present</button>
              <button onClick={() => markAll('absent')}  className="px-4 py-2 rounded-xl text-sm font-medium bg-red-50   dark:bg-red-900/30   text-red-700   dark:text-red-400   border border-red-200   dark:border-red-700   hover:bg-red-100   transition-colors">Mark All Absent</button>
              <button onClick={clearAll}                 className="px-4 py-2 rounded-xl text-sm font-medium bg-gray-50  dark:bg-gray-800     text-gray-600  dark:text-gray-400  border border-gray-200  dark:border-gray-700  hover:bg-gray-100  transition-colors">Clear All</button>
            </div>
          )}

          {loaded && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
              {students.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <Users className="h-10 w-10 text-gray-300 dark:text-gray-600 mb-3" />
                  <p className="text-sm text-gray-500 dark:text-gray-400">No active students found for this class</p>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700">
                          <th className="px-4 py-3 text-left   text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide w-16">#</th>
                          <th className="px-4 py-3 text-left   text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Student</th>
                          <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Status</th>
                          <th className="px-4 py-3 text-left   text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                        {students.map((st, idx) => {
                          const att    = attendance[st.id] || { status: '', remarks: '' };
                          const status = att.status as StatusKey | '';
                          return (
                            <tr key={st.id} className={`transition-colors ${status ? ROW_TINT[status] || '' : ''}`}>
                              <td className="px-4 py-2.5 text-center">
                                <p className="text-xs font-bold text-gray-700 dark:text-gray-300">{st.roll_no || idx + 1}</p>
                                {st.roll_no && <p className="text-[10px] text-gray-400">{idx + 1}</p>}
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-2.5">
                                  <Avatar photo={st.photo} first={st.first_name} last={st.last_name} />
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{st.first_name} {st.last_name}</p>
                                    <p className="text-xs text-gray-400 dark:text-gray-500 font-mono">{st.enrollment_no}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="flex items-center justify-center gap-1.5">
                                  {(Object.keys(STATUS_CFG) as StatusKey[]).map(s => {
                                    const cfg = STATUS_CFG[s]; const sel = status === s;
                                    return (
                                      <button key={s} title={cfg.title}
                                        onClick={() => canMarkAtt && setStatus(st.id, sel ? '' : s)}
                                        disabled={!canMarkAtt}
                                        className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-bold transition-all ${sel ? cfg.btnOn : cfg.btnOff} ${canMarkAtt ? 'hover:opacity-80' : 'cursor-not-allowed opacity-60'}`}
                                      >{cfg.label}</button>
                                    );
                                  })}
                                </div>
                              </td>
                              <td className="px-4 py-2.5">
                                <input type="text" value={att.remarks}
                                  onChange={e => setRemarks(st.id, e.target.value)}
                                  placeholder={canMarkAtt ? "Optional note…" : "No notes"}
                                  readOnly={!canMarkAtt}
                                  className="w-full max-w-[200px] px-2.5 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg text-xs text-gray-700 dark:text-gray-300 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-50"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between">
                    <p className="text-sm">
                      {stats.unmarked > 0
                        ? <span className="text-amber-600 dark:text-amber-400">{stats.unmarked} student{stats.unmarked !== 1 ? 's' : ''} unmarked</span>
                        : <span className="text-green-600 dark:text-green-400">All students marked ✓</span>
                      }
                    </p>
                    {canMarkAtt && (
                      <button onClick={saveAttendance} disabled={saving || stats.total === stats.unmarked}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50 hover:opacity-90 transition-all"
                        style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                      >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        {saving ? 'Saving…' : 'Save Attendance'}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ════════════ TAB 1 — VIEW REPORT ════════════ */}
      {tab === 1 && (
        <div className="space-y-4 no-print">
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className={LBL}>Class</label>
                <select value={selClass} onChange={e => setSelClass(e.target.value)} className={SEL}>
                  <option value="">Select class</option>
                  {uniqueClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className={LBL}>Student</label>
                <select value={rptStudentId} onChange={e => setRptStudentId(e.target.value)} disabled={students.length === 0} className={SEL}>
                  <option value="">Select student</option>
                  {students.map(s => <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>)}
                </select>
              </div>
              <div>
                <label className={LBL}>View</label>
                <ViewToggle value={rptView} onChange={v => { setRptView(v); setRptData([]); }} />
              </div>
              {rptView === 'monthly' ? (
                <>
                  <div>
                    <label className={LBL}>Month</label>
                    <select value={rptMonth} onChange={e => setRptMonth(e.target.value)} className={SEL}>
                      {MONTHS.map((m, i) => <option key={i} value={String(i + 1).padStart(2, '0')}>{m}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={LBL}>Year</label>
                    <select value={rptYear} onChange={e => setRptYear(e.target.value)} className={SEL}>
                      {CAL_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </div>
                </>
              ) : (
                <div>
                  <label className={LBL}>Academic Year</label>
                  <select value={rptAcYear} onChange={e => setRptAcYear(e.target.value)} className={SEL}>
                    {AC_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
              )}
              <button onClick={loadReport} disabled={!rptStudentId || rptLoading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50 hover:opacity-90 transition-all"
                style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
              >
                {rptLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calendar className="h-4 w-4" />}
                Load Report
              </button>
              {rptData.length > 0 && (
                <button onClick={() => triggerPrint('report')}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  <Printer className="h-4 w-4" /> Print
                </button>
              )}
            </div>
            {students.length === 0 && (
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-2">
                Load students first from the Mark Attendance tab, then select a student here.
              </p>
            )}
          </div>

          {rptView === 'monthly' && rptData.length > 0 && (() => {
            const { dim, fd, map } = buildCalendar();
            return (
              <div className="grid md:grid-cols-3 gap-4">
                <div className="md:col-span-2 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-5">
                  <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">{MONTHS[parseInt(rptMonth) - 1]} {rptYear}</h3>
                  <div className="grid grid-cols-7 mb-1">
                    {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => (
                      <div key={d} className="text-center text-xs font-semibold text-gray-400 dark:text-gray-500 py-1">{d}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {Array.from({ length: fd }).map((_, i) => <div key={`e${i}`} />)}
                    {Array.from({ length: dim }, (_, i) => i + 1).map(d => {
                      const ds  = `${rptYear}-${rptMonth}-${String(d).padStart(2, '0')}`;
                      const st  = map[ds];
                      const cls = st ? (DAY_COLORS[st] || 'bg-gray-100 dark:bg-gray-800 text-gray-500') : 'text-gray-400 dark:text-gray-500';
                      return (
                        <div key={d} className="flex items-center justify-center p-0.5">
                          <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-medium ${cls}`} title={st || 'No record'}>{d}</div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-3 mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
                    {[{label:'Present',color:'bg-green-400'},{label:'Absent',color:'bg-red-400'},{label:'Late',color:'bg-yellow-400'},{label:'Leave',color:'bg-blue-400'}].map(({ label, color }) => (
                      <div key={label} className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                        <div className={`h-3 w-3 rounded-full ${color}`} />{label}
                      </div>
                    ))}
                  </div>
                </div>
                <SummaryCard s={rptSummary} />
              </div>
            );
          })()}

          {rptView === 'full' && rptData.length > 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                {([
                  { label: 'Total',   value: rptSummary.total,   color: '#4f46e5' },
                  { label: 'Present', value: rptSummary.present, color: '#059669' },
                  { label: 'Absent',  value: rptSummary.absent,  color: '#dc2626' },
                  { label: 'Late',    value: rptSummary.late,    color: '#d97706' },
                  { label: 'Leave',   value: rptSummary.leave,   color: '#2563eb' },
                  { label: 'Pct %',   value: `${rptSummary.pct}%`,
                    color: parseFloat(rptSummary.pct) >= 75 ? '#059669' : parseFloat(rptSummary.pct) >= 50 ? '#d97706' : '#dc2626' },
                ] as const).map(({ label, value, color }) => (
                  <div key={label} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 px-3 py-2.5 text-center">
                    <p className="text-xl font-bold" style={{ color }}>{value}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{label}</p>
                  </div>
                ))}
              </div>
              <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700">
                  <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                    Full Session — {rptAcYear}
                    <span className="ml-2 text-xs font-normal text-gray-400">({rptData.length} records)</span>
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700">
                        {['#','Date','Day','Status','Remarks'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                      {sortedRptData.map((row, i) => {
                        const ds = (row.date as string).split('T')[0];
                        return (
                          <tr key={row.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors">
                            <td className="px-4 py-2.5 text-xs text-gray-400 tabular-nums">{i + 1}</td>
                            <td className="px-4 py-2.5 text-sm font-medium text-gray-900 dark:text-white tabular-nums">{fmtDate(ds)}</td>
                            <td className="px-4 py-2.5 text-sm text-gray-500 dark:text-gray-400">{fmtDay(ds)}</td>
                            <td className="px-4 py-2.5">
                              <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_BADGE[row.status] || 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'}`}>{row.status}</span>
                            </td>
                            <td className="px-4 py-2.5 text-sm text-gray-500 dark:text-gray-400">{row.remarks || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {!rptLoading && rptStudentId && rptData.length === 0 && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 flex flex-col items-center justify-center py-16">
              <Calendar className="h-10 w-10 text-gray-300 dark:text-gray-600 mb-3" />
              <p className="text-sm text-gray-500 dark:text-gray-400">No attendance records for this period</p>
            </div>
          )}
        </div>
      )}

      {/* ════════════ TAB 2 — CLASS SUMMARY ════════════ */}
      {tab === 2 && (
        <div className="space-y-4 no-print">
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className={LBL}>Class</label>
                <select value={selClass} onChange={e => setSelClass(e.target.value)} className={SEL}>
                  <option value="">Select class</option>
                  {uniqueClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className={LBL}>Section</label>
                <select value={selSec} onChange={e => setSelSec(e.target.value)} disabled={!selClass || sections.length === 0} className={SEL}>
                  <option value="">All sections</option>
                  {sections.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className={LBL}>View</label>
                <ViewToggle value={sumView} onChange={v => { setSumView(v); setSumData([]); }} />
              </div>
              {sumView === 'monthly' ? (
                <>
                  <div>
                    <label className={LBL}>Month</label>
                    <select value={sumMonth} onChange={e => setSumMonth(e.target.value)} className={SEL}>
                      {MONTHS.map((m, i) => <option key={i} value={String(i + 1).padStart(2, '0')}>{m}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={LBL}>Year</label>
                    <select value={sumYear} onChange={e => setSumYear(e.target.value)} className={SEL}>
                      {CAL_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </div>
                </>
              ) : (
                <div>
                  <label className={LBL}>Academic Year</label>
                  <select value={sumAcYear} onChange={e => setSumAcYear(e.target.value)} className={SEL}>
                    {AC_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
              )}
              <button onClick={loadSummary} disabled={!selClass || sumLoading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50 hover:opacity-90 transition-all"
                style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
              >
                {sumLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <BarChart3 className="h-4 w-4" />}
                Load Summary
              </button>
              {sumData.length > 0 && (
                <button onClick={() => triggerPrint('summary')}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  <Printer className="h-4 w-4" /> Print Report
                </button>
              )}
            </div>
          </div>

          {sumData.length > 0 ? (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
              {sumView === 'full' && (
                <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700">
                  <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                    Full Session — {sumAcYear}
                    <span className="ml-2 text-xs font-normal text-gray-400">({sumData.length} students)</span>
                  </p>
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700">
                      <th className="px-4 py-3 text-left   text-xs font-semibold text-gray-500   dark:text-gray-400   uppercase tracking-wide">Student</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500   dark:text-gray-400   uppercase tracking-wide">Total</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-green-600  dark:text-green-400  uppercase tracking-wide">Present</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-red-600    dark:text-red-400    uppercase tracking-wide">Absent</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-yellow-600 dark:text-yellow-400 uppercase tracking-wide">Late</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-blue-600   dark:text-blue-400   uppercase tracking-wide">Leave</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500   dark:text-gray-400   uppercase tracking-wide">Attendance %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                    {sumData.map(row => {
                      const pct = parseFloat(row.percentage) || 0;
                      return (
                        <tr key={row.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors">
                          <td className="px-4 py-3">
                            <p className="text-sm font-medium text-gray-900 dark:text-white">{row.first_name} {row.last_name}</p>
                            <p className="text-xs text-gray-400 dark:text-gray-500 font-mono">{row.enrollment_no}</p>
                          </td>
                          <td className="px-4 py-3 text-center text-sm font-medium text-gray-700 dark:text-gray-300">{row.total_days}</td>
                          <td className="px-4 py-3 text-center text-sm font-bold text-green-600  dark:text-green-400">{row.present_days}</td>
                          <td className="px-4 py-3 text-center text-sm font-bold text-red-600    dark:text-red-400">{row.absent_days}</td>
                          <td className="px-4 py-3 text-center text-sm font-bold text-yellow-600 dark:text-yellow-400">{row.late_days}</td>
                          <td className="px-4 py-3 text-center text-sm font-bold text-blue-600   dark:text-blue-400">{row.leave_days}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-gray-100 dark:bg-gray-700 rounded-full h-1.5 min-w-[60px]">
                                <div className={`h-1.5 rounded-full ${pct >= 75 ? 'bg-green-500' : pct >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`}
                                  style={{ width: `${Math.min(pct, 100)}%` }} />
                              </div>
                              <span className={`text-xs font-bold min-w-[38px] text-right ${pct >= 75 ? 'text-green-600 dark:text-green-400' : pct >= 50 ? 'text-yellow-600 dark:text-yellow-400' : 'text-red-600 dark:text-red-400'}`}>{pct}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : !sumLoading ? (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 flex flex-col items-center justify-center py-16">
              <BarChart3 className="h-10 w-10 text-gray-300 dark:text-gray-600 mb-3" />
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Select class and {sumView === 'monthly' ? 'month' : 'academic year'}, then click Load Summary
              </p>
            </div>
          ) : null}
        </div>
      )}

      {/* ════════════ TAB 3 — HOLIDAY CALENDAR ════════════ */}
      {tab === 3 && (
        <div className="space-y-4 no-print">

          {/* Top Controls */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className={LBL}>Academic Year</label>
                <select value={holAcYear} onChange={e => { setHolAcYear(e.target.value); setHolPage(1); }} className={SEL}>
                  {AC_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>

              {/* Weekly Off Settings */}
              <div>
              <label className={LBL}>Weekly Off</label>
              <select
              value={extraWeeklyOff === null ? 'null' : extraWeeklyOff}
              onChange={e => {
                const val = e.target.value === 'null' ? null : parseInt(e.target.value);
                setExtraWeeklyOff(val);
                if (user?.school_id) localStorage.setItem(`weekly_off_${user.school_id}`, String(val));
                toast.success('Weekly off updated');
              }}
              disabled={!canEditHol}
              className={SEL}
              >
              <option value="null">None</option>
              {WEEKLY_DAY_NAMES.map((name, i) => i !== 0 && (
                <option key={i} value={i}>{name}</option>
              ))}
              </select>
              </div>

              {canAddHol && (
              <>
              <button onClick={openBlankModal}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white hover:opacity-90 transition-all"
                style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
              >
                <Plus className="h-4 w-4" /> Add Holiday
              </button>
              <button onClick={() => { setSelectedBulk(new Set()); setShowBulkModal(true); }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-indigo-200 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
              >
                <CalendarX className="h-4 w-4" /> Add Bulk Holidays
              </button>
              </>
              )}
              {holLoading && <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />}
              </div>
              </div>
          {/* CHANGE 2: Holiday Summary Cards & Dashboard */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 shadow-sm space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {[
                { label: 'Total Session Days', value: sessionStats.totalDays, color: 'bg-indigo-500', icon: Calendar },
                { label: 'Working Days',       value: sessionStats.workingDays, color: 'bg-green-600',  icon: Users },
                { label: 'Total Holidays',     value: sessionStats.actualHolidays, color: 'bg-red-500',   icon: CalendarX },
                { label: 'Sundays',            value: sessionStats.sundays,        color: 'bg-gray-500',   icon: Calendar },
                { label: 'Weekly Off',         value: sessionStats.otherOff,       color: 'bg-gray-400',   icon: Calendar },
                { label: 'Events/Exams',       value: sessionStats.eventExams,     color: 'bg-blue-600',   icon: Info },
                { label: 'Non-Working Hol',    value: sessionStats.nonWorkingHolidays, color: 'bg-orange-500', icon: CalendarX },
              ].map(card => (
                <div key={card.label} className="bg-gray-50/50 dark:bg-gray-800/50 rounded-xl border border-gray-100 dark:border-gray-700 p-3 relative overflow-hidden group">
                  <div className={`absolute top-0 right-0 w-12 h-12 -mr-5 -mt-5 rounded-full opacity-5 ${card.color}`} />
                  <card.icon className={`h-4 w-4 mb-1.5 ${card.color.replace('bg-', 'text-')}`} />
                  <p className="text-xl font-black text-gray-900 dark:text-white leading-tight">{card.value}</p>
                  <p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-tight mt-0.5">{card.label}</p>
                </div>
              ))}
            </div>

            {/* Holidays Per Month Row */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 px-4 bg-indigo-50/30 dark:bg-indigo-900/10 rounded-xl border border-indigo-100/50 dark:border-indigo-900/20">
              <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-1.5">
                <BarChart3 className="h-3 w-3" /> Holidays per month:
              </span>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {sessionStats.months.map(({ year, month }, i) => {
                  const mKey = `${year}-${String(month + 1).padStart(2, '0')}`;
                  const count = sessionStats.monthCounts[mKey] || 0;
                  return (
                    <div key={mKey} className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">{MONTH_SHORT[month]}:</span>
                      <span className={`text-[11px] font-black ${count > 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-300 dark:text-gray-600'}`}>{count}</span>
                      {i < sessionStats.months.length - 1 && <span className="text-gray-200 dark:text-gray-800 ml-1 font-light">|</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Academic Year Calendar Grid */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                Academic Year Calendar — {holAcYear}
                <span className="ml-2 text-xs font-normal text-gray-400">({holidays.length} holidays)</span>
              </h3>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-3 mb-4 pb-3 border-b border-gray-100 dark:border-gray-700">
              {[
                { color: 'bg-red-500',         label: 'Holiday'    },
                { color: 'bg-orange-400',       label: 'Half Day'   },
                { color: 'bg-purple-500',       label: 'Event'      },
                { color: 'bg-blue-500',         label: 'Exam'       },
                { color: 'bg-gray-400',         label: 'Other'      },
                { color: 'bg-green-200',        label: 'Working'    },
                { color: 'bg-gray-200',         label: 'Weekly Off' },
              ].map(({ color, label }) => (
                <div key={label} className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                  <div className={`h-3 w-3 rounded-full ${color}`} />
                  {label}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {acYearMonths.map(({ year, month }) => (
                <MonthCalendar
                  key={`${year}-${month}`}
                  year={year} month={month}
                  holidayMap={holidayMap}
                  weeklyOff={weeklyOffDays}
                  todayStr={todayStr}
                  onDateClick={canEditHol ? openDateModal : () => {}}
                />
                ))}
                </div>
                </div>

                {/* Holidays List */}
                <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden shadow-sm">
                <div className="px-4 py-4 border-b border-gray-100 dark:border-gray-700 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Holidays List — {holAcYear}</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Manage and filter holiday records</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[10px] font-black rounded-full border border-indigo-100 dark:border-indigo-800 uppercase tracking-tighter">
                    {filteredHolidays.length} Found
                  </span>
                </div>
                </div>

                {/* CHANGE 1: Filter bar */}
                <div className="flex flex-wrap gap-3 items-end">
                <div className="flex-1 min-w-[200px] relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search holiday name..."
                    value={holSearch}
                    onChange={e => { setHolSearch(e.target.value); setHolPage(1); }}
                    className={SEL + ' w-full pl-9'}
                  />
                </div>
                <div className="w-full sm:w-auto">
                  <label className={LBL}>Month</label>
                  <select
                    value={holFilterMonth}
                    onChange={e => { setHolFilterMonth(e.target.value); setHolPage(1); }}
                    className={SEL + ' w-full sm:w-auto'}
                  >
                    <option value="all">All Months</option>
                    {MONTHS.map((m, i) => (
                      <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>
                    ))}
                  </select>
                </div>
                <div className="w-full sm:w-auto">
                  <label className={LBL}>Type</label>
                  <select
                    value={holFilterType}
                    onChange={e => { setHolFilterType(e.target.value); setHolPage(1); }}
                    className={SEL + ' w-full sm:w-auto'}
                  >
                    <option value="all">All Types</option>
                    {Object.entries(HOLIDAY_TYPE_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={() => { setHolFilterMonth('all'); setHolFilterType('all'); setHolSearch(''); setHolPage(1); }}
                  className="p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-500 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 transition-colors"
                  title="Clear Filters"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                </div>
                </div>

                {filteredHolidays.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                <div className="h-16 w-16 bg-gray-50 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                  <Filter className="h-8 w-8 text-gray-300 dark:text-gray-600" />
                </div>
                <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-1">No matching holidays</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 max-w-[200px]">Try adjusting your filters or search terms</p>
                {(holFilterMonth !== 'all' || holFilterType !== 'all' || holSearch) && (
                  <button
                    onClick={() => { setHolFilterMonth('all'); setHolFilterType('all'); setHolSearch(''); setHolPage(1); }}
                    className="mt-4 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Reset all filters
                  </button>
                )}
                </div>
                ) : (
                <>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700">
                        <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest w-12">SN</th>
                        <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Date</th>
                        <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Day</th>
                        <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Holiday Name</th>
                        <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Type</th>
                        {(canEditHol || canDeleteHol) && <th className="px-4 py-3 text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest">Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                      {paginatedHolidays.map((h, i) => {
                        const ds = (h.date as string).split('T')[0];
                        return (
                          <tr key={h.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors group">
                            <td className="px-4 py-3.5 text-xs text-gray-400 tabular-nums">{(holPage - 1) * 20 + i + 1}</td>
                            <td className="px-4 py-3.5 text-sm font-bold text-gray-900 dark:text-white tabular-nums">{fmtDate(ds)}</td>
                            <td className="px-4 py-3.5 text-sm text-gray-500 dark:text-gray-400 font-medium">{fmtDay(ds)}</td>
                            <td className="px-4 py-3.5 text-sm text-gray-900 dark:text-white font-medium">{h.name}</td>
                            <td className="px-4 py-3.5">
                              <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-tight ${HOLIDAY_BADGE[h.type] || HOLIDAY_BADGE.other}`}>
                                {HOLIDAY_TYPE_LABELS[h.type] || h.type}
                              </span>
                            </td>
                            {(canEditHol || canDeleteHol) && (
                              <td className="px-4 py-3.5 text-center">
                                <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  {canEditHol && (
                                    <button onClick={() => openDateModal(ds)}
                                      className="p-2 rounded-lg text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
                                      title="Edit Holiday"
                                    >
                                      <Pencil className="h-4 w-4" />
                                    </button>
                                  )}
                                  {canDeleteHol && (
                                    <button onClick={() => handleDeleteHoliday(h.id)}
                                      className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                                      title="Delete Holiday"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>                
                {/* Pagination & Count */}
                <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-700 flex flex-wrap items-center justify-between gap-3 bg-gray-50/30 dark:bg-gray-800/30">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                    Showing {paginatedHolidays.length} of {filteredHolidays.length} holidays
                  </p>
                  
                  {totalPages > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setHolPage(p => Math.max(1, p - 1))}
                        disabled={holPage === 1}
                        className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-30 hover:bg-white dark:hover:bg-gray-800 transition-colors"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <div className="flex items-center gap-1 px-2">
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                          <button
                            key={p}
                            onClick={() => setHolPage(p)}
                            className={`h-8 w-8 rounded-lg text-xs font-bold transition-all ${
                              holPage === p
                                ? 'bg-indigo-600 text-white shadow-md'
                                : 'text-gray-500 hover:bg-white dark:hover:bg-gray-800'
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => setHolPage(p => Math.min(totalPages, p + 1))}
                        disabled={holPage === totalPages}
                        className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-30 hover:bg-white dark:hover:bg-gray-800 transition-colors"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ════════════ PRINT: Class Summary ════════════ */}
      {printMode === 'summary' && sumData.length > 0 && (
        <div className="print-content">
          <div style={{ textAlign: 'center', marginBottom: 20, borderBottom: '2px solid #e5e7eb', paddingBottom: 12 }}>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#111827' }}>{user?.school_name || 'School'}</div>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#374151', marginTop: 4 }}>Attendance Report</div>
          </div>
          <div style={{ display: 'flex', gap: 32, marginBottom: 14, fontSize: 12, color: '#374151', flexWrap: 'wrap' }}>
            <span>Class: <strong>{selectedClass?.name || '—'}</strong></span>
            <span>Section: <strong>{selectedSection?.name || 'All'}</strong></span>
            <span>Period: <strong>{sumPeriodLabel}</strong></span>
            <span>Total Students: <strong>{sumData.length}</strong></span>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
            <thead>
              <tr>
                {['SR', 'Student Name', 'Enrollment No', 'Present', 'Absent', 'Late', 'Leave', 'Total', '%'].map(h => (
                  <th key={h} style={{ ...PTH, textAlign: h === 'Student Name' || h === 'Enrollment No' ? 'left' : 'center' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sumData.map((row, i) => {
                const pct = parseFloat(row.percentage) || 0;
                return (
                  <tr key={row.id} style={{ background: i % 2 === 0 ? '#fff' : '#f9fafb' }}>
                    <td style={{ ...PT, textAlign: 'center' }}>{i + 1}</td>
                    <td style={PT}>{row.first_name} {row.last_name}</td>
                    <td style={{ ...PT, fontFamily: 'monospace' }}>{row.enrollment_no}</td>
                    <td style={{ ...PT, textAlign: 'center', color: '#059669', fontWeight: 600 }}>{row.present_days}</td>
                    <td style={{ ...PT, textAlign: 'center', color: '#dc2626', fontWeight: 600 }}>{row.absent_days}</td>
                    <td style={{ ...PT, textAlign: 'center', color: '#d97706', fontWeight: 600 }}>{row.late_days}</td>
                    <td style={{ ...PT, textAlign: 'center', color: '#2563eb', fontWeight: 600 }}>{row.leave_days}</td>
                    <td style={{ ...PT, textAlign: 'center' }}>{row.total_days}</td>
                    <td style={{ ...PT, textAlign: 'center', fontWeight: 600, color: pct >= 75 ? '#059669' : pct >= 50 ? '#d97706' : '#dc2626' }}>{pct}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ marginTop: 16, paddingTop: 10, borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#6b7280' }}>
            <span>Generated on: {nowLabel()}</span>
            <span>Printed by: {user?.name}</span>
          </div>
        </div>
      )}

      {/* ════════════ PRINT: Student Report ════════════ */}
      {printMode === 'report' && rptData.length > 0 && (
        <div className="print-content">
          <div style={{ textAlign: 'center', marginBottom: 20, borderBottom: '2px solid #e5e7eb', paddingBottom: 12 }}>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#111827' }}>{user?.school_name || 'School'}</div>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#374151', marginTop: 4 }}>Student Attendance Report</div>
          </div>
          <div style={{ display: 'flex', gap: 24, marginBottom: 14, fontSize: 12, color: '#374151', flexWrap: 'wrap' }}>
            <span>Student: <strong>{selectedStudent ? `${selectedStudent.first_name} ${selectedStudent.last_name}` : '—'}</strong></span>
            <span>Enrollment: <strong>{selectedStudent?.enrollment_no || '—'}</strong></span>
            <span>Class: <strong>{selectedClass?.name}{selectedSection ? ` – ${selectedSection.name}` : ''}</strong></span>
            <span>Period: <strong>{rptPeriodLabel}</strong></span>
          </div>
          <div style={{ display: 'flex', gap: 0, marginBottom: 14, border: '1px solid #d1d5db', borderRadius: 6, overflow: 'hidden' }}>
            {([
              { label: 'Total Days', value: String(rptSummary.total),   color: '#4f46e5' },
              { label: 'Present',    value: String(rptSummary.present), color: '#059669' },
              { label: 'Absent',     value: String(rptSummary.absent),  color: '#dc2626' },
              { label: 'Late',       value: String(rptSummary.late),    color: '#d97706' },
              { label: 'Leave',      value: String(rptSummary.leave),   color: '#2563eb' },
              { label: 'Attendance', value: `${rptSummary.pct}%`,
                color: parseFloat(rptSummary.pct) >= 75 ? '#059669' : parseFloat(rptSummary.pct) >= 50 ? '#d97706' : '#dc2626' },
            ]).map(({ label, value, color }, idx) => (
              <div key={label} style={{ flex: 1, textAlign: 'center', padding: '8px 4px', borderLeft: idx > 0 ? '1px solid #d1d5db' : 'none' }}>
                <div style={{ fontSize: 16, fontWeight: 700, color }}>{value}</div>
                <div style={{ fontSize: 10, color: '#6b7280', marginTop: 2 }}>{label}</div>
              </div>
            ))}
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
            <thead>
              <tr>
                {['#', 'Date', 'Day', 'Status', 'Remarks'].map(h => <th key={h} style={PTH}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {sortedRptData.map((row, i) => {
                const ds = (row.date as string).split('T')[0];
                return (
                  <tr key={row.id} style={{ background: i % 2 === 0 ? '#fff' : '#f9fafb' }}>
                    <td style={{ ...PT, textAlign: 'center' }}>{i + 1}</td>
                    <td style={PT}>{fmtDate(ds)}</td>
                    <td style={PT}>{fmtDay(ds)}</td>
                    <td style={{ ...PT, color: PRINT_STATUS_COLOR[row.status] || '#374151', fontWeight: 600, textTransform: 'capitalize' }}>{row.status}</td>
                    <td style={{ ...PT, color: '#6b7280' }}>{row.remarks || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ marginTop: 16, paddingTop: 10, borderTop: '1px solid #e5e7eb', fontSize: 11, color: '#6b7280' }}>
            Generated on: {nowLabel()} | Printed by: {user?.name}
          </div>
        </div>
      )}

      {/* ════════════ MODAL: Add / Edit Holiday ════════════ */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-6 border border-gray-100 dark:border-gray-700"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {editHol ? 'Edit Holiday' : 'Add Holiday'}
              </h3>
              <button onClick={() => setShowAddModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                <X className="h-4 w-4 text-gray-500" />
              </button>
            </div>

            <div className="space-y-4">
              {!editHol && (
                <div className="flex gap-4 mb-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" checked={modalMode === 'single'} onChange={() => setModalMode('single')} className="h-4 w-4 text-indigo-600 focus:ring-indigo-500" />
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Single Date</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" checked={modalMode === 'range'} onChange={() => setModalMode('range')} className="h-4 w-4 text-indigo-600 focus:ring-indigo-500" />
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Date Range</span>
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className={LBL}>{modalMode === 'range' ? 'From Date' : 'Date'}</label>
                  <input
                    type="date" value={modalDate}
                    onChange={e => !editHol && setModalDate(e.target.value)}
                    readOnly={!!editHol}
                    className={SEL + ' w-full ' + (editHol ? 'opacity-70 cursor-default' : '')}
                  />
                </div>
                {modalMode === 'range' && (
                  <div>
                    <label className={LBL}>To Date</label>
                    <input
                      type="date" value={modalToDate}
                      onChange={e => setModalToDate(e.target.value)}
                      className={SEL + ' w-full'}
                    />
                  </div>
                )}
              </div>

              <div>
                <label className={LBL}>Holiday Name</label>
                <input
                  type="text" value={modalName}
                  onChange={e => setModalName(e.target.value)}
                  placeholder="e.g. Independence Day"
                  className={SEL + ' w-full'}
                  autoFocus
                />
              </div>
              <div>
                <label className={LBL}>Type</label>
                <select value={modalType} onChange={e => setModalType(e.target.value)} className={SEL + ' w-full'}>
                  <option value="holiday">Holiday</option>
                  <option value="half_day">Half Day</option>
                  <option value="event">Event</option>
                  <option value="exam">Exam</option>
                  <option value="other">Other</option>
                </select>
              </div>

              {modalMode === 'range' && (
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="exclSun" checked={excludeSun} onChange={e => setExcludeSun(e.target.checked)} className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500" />
                  <label htmlFor="exclSun" className="text-xs text-gray-500 dark:text-gray-400 font-medium cursor-pointer">Exclude Sundays</label>
                </div>
              )}

              {rangePreview && (
                <div className="p-2.5 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800 rounded-xl text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                  {rangePreview}
                </div>
              )}

              <div className="flex items-center gap-3 pt-1">
                {editHol && (
                  <button
                    onClick={() => handleDeleteHoliday(editHol.id)}
                    className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-medium bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-700 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
                <button
                  onClick={saveHolidayModal}
                  disabled={modalSaving || !modalDate || !modalName.trim() || (modalMode === 'range' && !modalToDate)}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50 hover:opacity-90 transition-all"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  {modalSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {modalSaving ? 'Saving…' : editHol ? 'Update Holiday' : 'Add Holiday'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════════ MODAL: Bulk Add Holidays ════════════ */}
      {showBulkModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setShowBulkModal(false)}
        >
          <div
            className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col border border-gray-100 dark:border-gray-700"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-700">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Bulk Add Holidays</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Select holidays for {holAcYear}</p>
              </div>
              <button onClick={() => setShowBulkModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                <X className="h-4 w-4 text-gray-500" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {bulkList.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10">
                  <CalendarX className="h-8 w-8 text-gray-300 dark:text-gray-600 mb-2" />
                  <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                    No pre-defined holidays for {holAcYear}.<br />
                    Use &ldquo;Add Holiday&rdquo; to add individually.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs text-gray-500 dark:text-gray-400">{selectedBulk.size} of {bulkList.length} selected</span>
                    <div className="flex gap-3">
                      <button onClick={() => setSelectedBulk(new Set(bulkList.map((_, i) => i)))}
                        className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                      >Select All</button>
                      <button onClick={() => setSelectedBulk(new Set())}
                        className="text-xs text-gray-500 dark:text-gray-400 hover:underline"
                      >Clear</button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    {bulkList.map((h, i) => (
                      <label key={i}
                        className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={selectedBulk.has(i)}
                          onChange={e => {
                            const s = new Set(selectedBulk);
                            e.target.checked ? s.add(i) : s.delete(i);
                            setSelectedBulk(s);
                          }}
                          className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 dark:text-white">{h.name}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {fmtDate(h.date)} · {fmtDay(h.date)} ·{' '}
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${HOLIDAY_BADGE[h.type] || HOLIDAY_BADGE.other}`}>
                              {HOLIDAY_TYPE_LABELS[h.type] || h.type}
                            </span>
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>

            {bulkList.length > 0 && (
              <div className="p-4 border-t border-gray-100 dark:border-gray-700">
                <button
                  onClick={handleBulkAdd}
                  disabled={selectedBulk.size === 0 || modalSaving}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50 hover:opacity-90 transition-all"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  {modalSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  {modalSaving ? 'Adding…' : `Add ${selectedBulk.size || ''} Selected Holidays`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import {
  Calendar, Users, AlertCircle, Save,
  Loader2, BarChart3, ChevronLeft, ChevronRight,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ClassItem   { id: number; name: string; display_order: number; }
interface SectionItem { id: number; name: string; class_id: number; }

interface StudentRow {
  id:                  number;
  first_name:          string;
  last_name:           string;
  enrollment_no:       string;
  photo:               string | null;
  roll_no:             string | null;
  attendance_status:   string | null;
  attendance_remarks:  string | null;
  attendance_id:       number | null;
}

interface AttRecord { status: string; remarks: string; }

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_CFG = {
  present: { label: 'P',  title: 'Present', btnOn: 'bg-green-500  text-white ring-2 ring-green-400  ring-offset-1', btnOff: 'bg-green-50  dark:bg-green-900/30  text-green-700  dark:text-green-400' },
  absent:  { label: 'A',  title: 'Absent',  btnOn: 'bg-red-500    text-white ring-2 ring-red-400    ring-offset-1', btnOff: 'bg-red-50    dark:bg-red-900/30    text-red-700    dark:text-red-400'   },
  late:    { label: 'L',  title: 'Late',    btnOn: 'bg-yellow-500 text-white ring-2 ring-yellow-400 ring-offset-1', btnOff: 'bg-yellow-50 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400' },
  leave:   { label: 'LV', title: 'Leave',   btnOn: 'bg-blue-500   text-white ring-2 ring-blue-400   ring-offset-1', btnOff: 'bg-blue-50   dark:bg-blue-900/30   text-blue-700   dark:text-blue-400'  },
} as const;

type StatusKey = keyof typeof STATUS_CFG;

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];
const YEARS = Array.from({ length: 5 }, (_, i) => String(new Date().getFullYear() - 2 + i));

const DAY_COLORS: Record<string, string> = {
  present: 'bg-green-400  text-white',
  absent:  'bg-red-400    text-white',
  late:    'bg-yellow-400 text-white',
  leave:   'bg-blue-400   text-white',
  holiday: 'bg-gray-300 dark:bg-gray-600 text-gray-600 dark:text-gray-300',
};

const ROW_TINT: Record<string, string> = {
  present: 'bg-green-50/40  dark:bg-green-900/10',
  absent:  'bg-red-50/40    dark:bg-red-900/10',
  late:    'bg-yellow-50/40 dark:bg-yellow-900/10',
  leave:   'bg-blue-50/40   dark:bg-blue-900/10',
};

const SEL   = 'px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-200 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed';
const LBL   = 'block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 uppercase tracking-wide';

function today() { return new Date().toISOString().split('T')[0]; }

// ─── Avatar ───────────────────────────────────────────────────────────────────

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

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AttendancePage() {
  const [user, setUser]       = useState<any>(null);
  const [tab,  setTab]        = useState<0 | 1 | 2>(0);

  // shared filters
  const [classes,   setClasses]   = useState<ClassItem[]>([]);
  const [sections,  setSections]  = useState<SectionItem[]>([]);
  const [selClass,  setSelClass]  = useState('');
  const [selSec,    setSelSec]    = useState('');

  // ── TAB 0: Mark Attendance ─────────────────────────────────────────────────
  const [date,          setDate]          = useState(today());
  const [students,      setStudents]      = useState<StudentRow[]>([]);
  const [attendance,    setAttendance]    = useState<Record<number, AttRecord>>({});
  const [loading,       setLoading]       = useState(false);
  const [saving,        setSaving]        = useState(false);
  const [loaded,        setLoaded]        = useState(false);
  const [alreadyMarked, setAlreadyMarked] = useState(false);

  // ── TAB 1: View Report ─────────────────────────────────────────────────────
  const [rptStudentId, setRptStudentId] = useState('');
  const [rptMonth,     setRptMonth]     = useState(String(new Date().getMonth() + 1).padStart(2, '0'));
  const [rptYear,      setRptYear]      = useState(String(new Date().getFullYear()));
  const [rptData,      setRptData]      = useState<any[]>([]);
  const [rptLoading,   setRptLoading]   = useState(false);

  // ── TAB 2: Class Summary ───────────────────────────────────────────────────
  const [sumMonth,   setSumMonth]   = useState(String(new Date().getMonth() + 1).padStart(2, '0'));
  const [sumYear,    setSumYear]    = useState(String(new Date().getFullYear()));
  const [sumData,    setSumData]    = useState<any[]>([]);
  const [sumLoading, setSumLoading] = useState(false);

  // ── Init ───────────────────────────────────────────────────────────────────
  useEffect(() => {
    setUser(getUser());
    api.get('/classes').then(r => setClasses(r.data.classes || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selClass) { setSections([]); setSelSec(''); setStudents([]); setLoaded(false); return; }
    api.get('/classes/sections', { params: { class_id: selClass } })
      .then(r => setSections(r.data.sections || []))
      .catch(() => setSections([]));
    setSelSec('');
    setStudents([]);
    setLoaded(false);
  }, [selClass]);

  // ── TAB 0 helpers ──────────────────────────────────────────────────────────

  const loadStudents = async () => {
    if (!selClass || !date) { toast.error('Select class and date'); return; }
    setLoading(true);
    setLoaded(false);
    try {
      const res  = await api.get('/attendance', {
        params: { class_id: selClass, section_id: selSec || undefined, date },
      });
      const rows: StudentRow[] = res.data.students || [];
      setStudents(rows);
      const map: Record<number, AttRecord> = {};
      rows.forEach(s => {
        map[s.id] = { status: s.attendance_status || '', remarks: s.attendance_remarks || '' };
      });
      setAttendance(map);
      setAlreadyMarked(rows.some(s => s.attendance_status !== null));
      setLoaded(true);
    } catch { toast.error('Failed to load students'); }
    finally  { setLoading(false); }
  };

  const setStatus  = (id: number, status: string) =>
    setAttendance(p => ({ ...p, [id]: { ...p[id], status } }));
  const setRemarks = (id: number, remarks: string) =>
    setAttendance(p => ({ ...p, [id]: { ...p[id], remarks } }));
  const markAll  = (status: StatusKey) =>
    setAttendance(p => Object.fromEntries(students.map(s => [s.id, { status, remarks: p[s.id]?.remarks || '' }])));
  const clearAll = () =>
    setAttendance(Object.fromEntries(students.map(s => [s.id, { status: '', remarks: '' }])));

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
        class_id:       parseInt(selClass),
        section_id:     selSec ? parseInt(selSec) : null,
        date,
        school_id:      user?.school_id,
        attendance_data: marked.map(([sid, v]) => ({
          student_id: parseInt(sid),
          status:     v.status,
          remarks:    v.remarks || null,
        })),
      });
      toast.success(`Attendance saved for ${marked.length} students!`);
      setAlreadyMarked(true);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save attendance');
    } finally { setSaving(false); }
  };

  // ── TAB 1 helpers ──────────────────────────────────────────────────────────

  const loadReport = async () => {
    if (!rptStudentId) { toast.error('Select a student'); return; }
    setRptLoading(true);
    try {
      const res = await api.get(`/attendance/student/${rptStudentId}`, {
        params: { month: rptMonth, year: rptYear },
      });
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
    pct: rptData.length > 0
      ? ((rptData.filter(r => r.status === 'present' || r.status === 'late').length / rptData.length) * 100).toFixed(1)
      : '0',
  };

  const buildCalendar = () => {
    const yr  = parseInt(rptYear);
    const mo  = parseInt(rptMonth);
    const dim = new Date(yr, mo, 0).getDate();
    const fd  = new Date(yr, mo - 1, 1).getDay();
    const map: Record<string, string> = {};
    rptData.forEach(r => { map[(r.date as string).split('T')[0]] = r.status; });
    return { dim, fd, map };
  };

  // ── TAB 2 helpers ──────────────────────────────────────────────────────────

  const loadSummary = async () => {
    if (!selClass) { toast.error('Select a class'); return; }
    setSumLoading(true);
    try {
      const res = await api.get('/attendance/summary', {
        params: { class_id: selClass, section_id: selSec || undefined, month: sumMonth, year: sumYear },
      });
      setSumData(res.data.summary || []);
    } catch { toast.error('Failed to load summary'); }
    finally  { setSumLoading(false); }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      <Toaster position="top-right" />

      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Attendance</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Mark and manage daily student attendance</p>
      </div>

      {/* Tab bar */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-1.5">
        <div className="flex gap-1">
          {(['Mark Attendance', 'View Report', 'Class Summary'] as const).map((label, i) => (
            <button
              key={i}
              onClick={() => setTab(i as 0 | 1 | 2)}
              className={`flex-1 py-2 px-3 rounded-xl text-sm font-medium transition-all ${
                tab === i ? 'text-white shadow-sm' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
              }`}
              style={tab === i ? { background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' } : {}}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          TAB 0 — MARK ATTENDANCE
      ══════════════════════════════════════════════════════════════════════ */}
      {tab === 0 && (
        <div className="space-y-4">

          {/* Filter bar */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className={LBL}>Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={e => { setDate(e.target.value); setLoaded(false); setStudents([]); }}
                  className={SEL}
                />
              </div>
              <div>
                <label className={LBL}>Class</label>
                <select value={selClass} onChange={e => setSelClass(e.target.value)} className={SEL}>
                  <option value="">Select class</option>
                  {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className={LBL}>Section</label>
                <select
                  value={selSec}
                  onChange={e => { setSelSec(e.target.value); setLoaded(false); setStudents([]); }}
                  disabled={!selClass || sections.length === 0}
                  className={SEL}
                >
                  <option value="">All sections</option>
                  {sections.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <button
                onClick={loadStudents}
                disabled={!selClass || loading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50 hover:opacity-90 transition-all"
                style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />}
                Load Students
              </button>
            </div>
          </div>

          {/* Already-marked banner */}
          {loaded && alreadyMarked && (
            <div className="flex items-center gap-2.5 px-4 py-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl text-sm text-amber-800 dark:text-amber-300">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              Attendance already marked for this date — you can still edit and re-save.
            </div>
          )}

          {/* Stats */}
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

          {/* Quick actions */}
          {loaded && students.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button onClick={() => markAll('present')} className="px-4 py-2 rounded-xl text-sm font-medium bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-700 hover:bg-green-100 dark:hover:bg-green-900/50 transition-colors">
                Mark All Present
              </button>
              <button onClick={() => markAll('absent')} className="px-4 py-2 rounded-xl text-sm font-medium bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-700 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors">
                Mark All Absent
              </button>
              <button onClick={clearAll} className="px-4 py-2 rounded-xl text-sm font-medium bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                Clear All
              </button>
            </div>
          )}

          {/* Students table */}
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
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide w-16">#</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Student</th>
                          <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Status</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                        {students.map((st, idx) => {
                          const att    = attendance[st.id] || { status: '', remarks: '' };
                          const status = att.status as StatusKey | '';
                          return (
                            <tr key={st.id} className={`transition-colors ${status ? ROW_TINT[status] || '' : ''}`}>

                              {/* Roll / index */}
                              <td className="px-4 py-2.5 text-center">
                                <p className="text-xs font-bold text-gray-700 dark:text-gray-300">{st.roll_no || idx + 1}</p>
                                {st.roll_no && <p className="text-[10px] text-gray-400">{idx + 1}</p>}
                              </td>

                              {/* Name */}
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-2.5">
                                  <Avatar photo={st.photo} first={st.first_name} last={st.last_name} />
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                                      {st.first_name} {st.last_name}
                                    </p>
                                    <p className="text-xs text-gray-400 dark:text-gray-500 font-mono">{st.enrollment_no}</p>
                                  </div>
                                </div>
                              </td>

                              {/* P / A / L / LV buttons */}
                              <td className="px-4 py-2.5">
                                <div className="flex items-center justify-center gap-1.5">
                                  {(Object.keys(STATUS_CFG) as StatusKey[]).map(s => {
                                    const cfg      = STATUS_CFG[s];
                                    const selected = status === s;
                                    return (
                                      <button
                                        key={s}
                                        title={cfg.title}
                                        onClick={() => setStatus(st.id, selected ? '' : s)}
                                        className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-bold transition-all ${selected ? cfg.btnOn : cfg.btnOff} hover:opacity-80`}
                                      >
                                        {cfg.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </td>

                              {/* Remarks */}
                              <td className="px-4 py-2.5">
                                <input
                                  type="text"
                                  value={att.remarks}
                                  onChange={e => setRemarks(st.id, e.target.value)}
                                  placeholder="Optional note…"
                                  className="w-full max-w-[200px] px-2.5 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg text-xs text-gray-700 dark:text-gray-300 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Footer / save */}
                  <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between">
                    <p className="text-sm">
                      {stats.unmarked > 0
                        ? <span className="text-amber-600 dark:text-amber-400">{stats.unmarked} student{stats.unmarked !== 1 ? 's' : ''} unmarked</span>
                        : <span className="text-green-600 dark:text-green-400">All students marked ✓</span>
                      }
                    </p>
                    <button
                      onClick={saveAttendance}
                      disabled={saving || stats.total === stats.unmarked}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50 hover:opacity-90 transition-all"
                      style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      {saving ? 'Saving…' : 'Save Attendance'}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          TAB 1 — VIEW REPORT (monthly calendar for one student)
      ══════════════════════════════════════════════════════════════════════ */}
      {tab === 1 && (
        <div className="space-y-4">

          {/* Filters */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className={LBL}>Class</label>
                <select value={selClass} onChange={e => setSelClass(e.target.value)} className={SEL}>
                  <option value="">Select class</option>
                  {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className={LBL}>Student</label>
                <select value={rptStudentId} onChange={e => setRptStudentId(e.target.value)} disabled={students.length === 0} className={SEL}>
                  <option value="">Select student</option>
                  {students.map(s => (
                    <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LBL}>Month</label>
                <select value={rptMonth} onChange={e => setRptMonth(e.target.value)} className={SEL}>
                  {MONTHS.map((m, i) => <option key={i} value={String(i + 1).padStart(2, '0')}>{m}</option>)}
                </select>
              </div>
              <div>
                <label className={LBL}>Year</label>
                <select value={rptYear} onChange={e => setRptYear(e.target.value)} className={SEL}>
                  {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
              <button
                onClick={loadReport}
                disabled={!rptStudentId || rptLoading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50 hover:opacity-90 transition-all"
                style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
              >
                {rptLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calendar className="h-4 w-4" />}
                Load Report
              </button>
            </div>
            {students.length === 0 && (
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-2">
                Load students first from the Mark Attendance tab, then select a student here.
              </p>
            )}
          </div>

          {/* Calendar + summary */}
          {rptData.length > 0 && (() => {
            const { dim, fd, map } = buildCalendar();
            return (
              <div className="grid md:grid-cols-3 gap-4">
                {/* Calendar */}
                <div className="md:col-span-2 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-5">
                  <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                    {MONTHS[parseInt(rptMonth) - 1]} {rptYear}
                  </h3>

                  {/* Day-of-week headers */}
                  <div className="grid grid-cols-7 mb-1">
                    {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => (
                      <div key={d} className="text-center text-xs font-semibold text-gray-400 dark:text-gray-500 py-1">{d}</div>
                    ))}
                  </div>

                  {/* Day cells */}
                  <div className="grid grid-cols-7 gap-1">
                    {/* empty leading cells */}
                    {Array.from({ length: fd }).map((_, i) => <div key={`e${i}`} />)}
                    {/* day cells */}
                    {Array.from({ length: dim }, (_, i) => i + 1).map(d => {
                      const ds  = `${rptYear}-${rptMonth}-${String(d).padStart(2, '0')}`;
                      const st  = map[ds];
                      const cls = st ? (DAY_COLORS[st] || 'bg-gray-100 dark:bg-gray-800 text-gray-500') : 'text-gray-400 dark:text-gray-500';
                      return (
                        <div key={d} className="flex items-center justify-center p-0.5">
                          <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-medium ${cls}`} title={st || 'No record'}>
                            {d}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Legend */}
                  <div className="flex flex-wrap gap-3 mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
                    {[
                      { label: 'Present', color: 'bg-green-400'  },
                      { label: 'Absent',  color: 'bg-red-400'    },
                      { label: 'Late',    color: 'bg-yellow-400' },
                      { label: 'Leave',   color: 'bg-blue-400'   },
                    ].map(({ label, color }) => (
                      <div key={label} className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                        <div className={`h-3 w-3 rounded-full ${color}`} />
                        {label}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Summary card */}
                <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Summary</h3>
                  <div className="space-y-3">
                    {([
                      { label: 'Total Days', value: rptSummary.total,   color: '#4f46e5' },
                      { label: 'Present',    value: rptSummary.present, color: '#059669' },
                      { label: 'Absent',     value: rptSummary.absent,  color: '#dc2626' },
                      { label: 'Late',       value: rptSummary.late,    color: '#d97706' },
                      { label: 'Leave',      value: rptSummary.leave,   color: '#2563eb' },
                    ] as const).map(({ label, value, color }) => (
                      <div key={label} className="flex items-center justify-between">
                        <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
                        <span className="text-sm font-bold" style={{ color }}>{value}</span>
                      </div>
                    ))}
                    <div className="pt-3 border-t border-gray-100 dark:border-gray-700">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">Attendance %</span>
                        <span className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{rptSummary.pct}%</span>
                      </div>
                      <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full ${parseFloat(rptSummary.pct) >= 75 ? 'bg-green-500' : parseFloat(rptSummary.pct) >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`}
                          style={{ width: `${rptSummary.pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {!rptLoading && rptStudentId && rptData.length === 0 && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 flex flex-col items-center justify-center py-16">
              <Calendar className="h-10 w-10 text-gray-300 dark:text-gray-600 mb-3" />
              <p className="text-sm text-gray-500 dark:text-gray-400">No attendance records for this period</p>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          TAB 2 — CLASS SUMMARY
      ══════════════════════════════════════════════════════════════════════ */}
      {tab === 2 && (
        <div className="space-y-4">

          {/* Filters */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className={LBL}>Class</label>
                <select value={selClass} onChange={e => setSelClass(e.target.value)} className={SEL}>
                  <option value="">Select class</option>
                  {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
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
                <label className={LBL}>Month</label>
                <select value={sumMonth} onChange={e => setSumMonth(e.target.value)} className={SEL}>
                  {MONTHS.map((m, i) => <option key={i} value={String(i + 1).padStart(2, '0')}>{m}</option>)}
                </select>
              </div>
              <div>
                <label className={LBL}>Year</label>
                <select value={sumYear} onChange={e => setSumYear(e.target.value)} className={SEL}>
                  {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
              <button
                onClick={loadSummary}
                disabled={!selClass || sumLoading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50 hover:opacity-90 transition-all"
                style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
              >
                {sumLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <BarChart3 className="h-4 w-4" />}
                Load Summary
              </button>
            </div>
          </div>

          {/* Summary table */}
          {sumData.length > 0 ? (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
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
                            <p className="text-sm font-medium text-gray-900 dark:text-white">
                              {row.first_name} {row.last_name}
                            </p>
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
                                <div
                                  className={`h-1.5 rounded-full ${pct >= 75 ? 'bg-green-500' : pct >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`}
                                  style={{ width: `${Math.min(pct, 100)}%` }}
                                />
                              </div>
                              <span className={`text-xs font-bold min-w-[38px] text-right ${pct >= 75 ? 'text-green-600 dark:text-green-400' : pct >= 50 ? 'text-yellow-600 dark:text-yellow-400' : 'text-red-600 dark:text-red-400'}`}>
                                {pct}%
                              </span>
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
              <p className="text-sm text-gray-500 dark:text-gray-400">Select class and month, then click Load Summary</p>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

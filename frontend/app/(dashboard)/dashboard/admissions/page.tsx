'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import {
  Plus, Search, X, Loader2, Eye, GraduationCap,
  Users, CalendarDays, UserRound, ClipboardList,
  ChevronLeft, ChevronRight, ArrowUpRight,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Student {
  id: number;
  enrollment_no: string;
  sr_no: string;
  first_name: string;
  last_name: string;
  gender: string;
  status: string;
  class_name: string;
  section_name: string;
  father_name: string;
  father_mobile: string;
  mobile: string;
  photo_url: string;
  academic_year: string;
  admission_date: string;
  is_pre_registered: boolean;
  pre_registration_no: string;
}

interface ClassItem { id: number; name: string; display_order: number; }

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  active:      { label: 'Active',    color: '#059669', bg: '#ecfdf5' },
  inactive:    { label: 'Inactive',  color: '#6b7280', bg: '#f3f4f6' },
  transferred: { label: 'TC Issued', color: '#2563eb', bg: '#eff6ff' },
  passed_out:  { label: 'Detained',  color: '#d97706', bg: '#fffbeb' },
  dropped:     { label: 'Left',      color: '#dc2626', bg: '#fef2f2' },
};

function getDefaultYear() {
  const now = new Date();
  const sy  = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${sy}-${String(sy + 1).slice(2)}`;
}

const ACADEMIC_YEARS = Array.from({ length: 11 }, (_, i) => {
  const sy = 2020 + i;
  return `${sy}-${String(sy + 1).slice(2)}`;
});

function fmtDate(d?: string) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function thisMonth(d?: string) {
  if (!d) return false;
  const now = new Date();
  const dt  = new Date(d);
  return dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear();
}

function Avatar({ photo, first, last }: { photo?: string; first: string; last?: string }) {
  const initials = `${first?.[0] || ''}${last?.[0] || ''}`.toUpperCase() || '?';
  const palette  = ['#4f46e5', '#7c3aed', '#0891b2', '#059669', '#d97706', '#dc2626'];
  const bg       = palette[(first?.charCodeAt(0) || 0) % palette.length];
  if (photo) return <img src={photo} alt={first} className="h-9 w-9 rounded-full object-cover flex-shrink-0" />;
  return (
    <div className="h-9 w-9 rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold" style={{ background: bg }}>
      {initials}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AdmissionsPage() {
  const router = useRouter();

  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [classes,     setClasses]     = useState<ClassItem[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [activeTab,   setActiveTab]   = useState<'admissions' | 'preregistered'>('admissions');

  // Filters
  const [search,      setSearch]      = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterGender,setFilterGender]= useState('');
  const [filterFrom,  setFilterFrom]  = useState('');
  const [filterTo,    setFilterTo]    = useState('');
  const [filterYear,  setFilterYear]  = useState(getDefaultYear());

  // Pagination
  const [page, setPage] = useState(1);
  const PER_PAGE = 20;

  const searchTimer   = useRef<NodeJS.Timeout>();
  const filterMounted = useRef(false);

  useEffect(() => {
    api.get('/classes').then(r => setClasses(r.data.classes)).catch(() => {});
    fetchStudents();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!filterMounted.current) { filterMounted.current = true; return; }
    fetchStudents();
  }, [filterYear]); // eslint-disable-line react-hooks/exhaustive-deps

  // Debounce search
  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setPage(1), 300);
    return () => clearTimeout(searchTimer.current);
  }, [search, filterClass, filterGender, filterFrom, filterTo]);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      // Load up to 500 students for the selected year (admissions page is year-scoped)
      const res = await api.get('/students', {
        params: { academic_year: filterYear || undefined, limit: 500, page: 1 }
      });
      setAllStudents(res.data.students || []);
      setPage(1);
    } catch {
      toast.error('Failed to fetch admissions');
    } finally {
      setLoading(false);
    }
  };

  // ── Derived lists ──────────────────────────────────────────────────────────

  const admissions    = allStudents.filter(s => !s.is_pre_registered);
  const preRegistered = allStudents.filter(s => s.is_pre_registered);

  const applyFilters = (list: Student[]) => {
    return list.filter(s => {
      const name = [s.first_name, s.last_name].filter(Boolean).join(' ').toLowerCase();
      const matchSearch = !search || name.includes(search.toLowerCase()) ||
        s.enrollment_no?.toLowerCase().includes(search.toLowerCase()) ||
        s.sr_no?.toLowerCase().includes(search.toLowerCase()) ||
        s.father_name?.toLowerCase().includes(search.toLowerCase()) ||
        s.father_mobile?.includes(search);
      const matchClass  = !filterClass  || s.class_name === filterClass;
      const matchGender = !filterGender || s.gender?.toLowerCase() === filterGender;
      const matchFrom   = !filterFrom   || (s.admission_date && s.admission_date >= filterFrom);
      const matchTo     = !filterTo     || (s.admission_date && s.admission_date.split('T')[0] <= filterTo);
      return matchSearch && matchClass && matchGender && matchFrom && matchTo;
    });
  };

  const filteredAdmissions    = applyFilters(admissions).sort(
    (a, b) => (b.admission_date || '').localeCompare(a.admission_date || '')
  );
  const filteredPreRegistered = preRegistered.filter(s => {
    const name = [s.first_name, s.last_name].filter(Boolean).join(' ').toLowerCase();
    return !search || name.includes(search.toLowerCase()) ||
      s.pre_registration_no?.toLowerCase().includes(search.toLowerCase());
  });

  // Paginate
  const activeList = activeTab === 'admissions' ? filteredAdmissions : filteredPreRegistered;
  const totalPages = Math.max(1, Math.ceil(activeList.length / PER_PAGE));
  const safePage   = Math.min(page, totalPages);
  const pageList   = activeList.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  // Stats
  const totalThisYear  = admissions.length;
  const totalThisMonth = admissions.filter(s => thisMonth(s.admission_date)).length;
  const totalBoys      = admissions.filter(s => s.gender?.toLowerCase() === 'male').length;
  const totalGirls     = admissions.filter(s => s.gender?.toLowerCase() === 'female').length;

  const hasFilters = !!(search || filterClass || filterGender || filterFrom || filterTo);
  const clearFilters = () => {
    setSearch(''); setFilterClass(''); setFilterGender('');
    setFilterFrom(''); setFilterTo('');
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Admissions</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {totalThisYear} admission{totalThisYear !== 1 ? 's' : ''} in {filterYear || 'all years'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={filterYear}
            onChange={e => { setFilterYear(e.target.value); }}
            className="px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-200 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Years</option>
            {ACADEMIC_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <button
            onClick={() => router.push('/dashboard/students/new')}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
          >
            <Plus className="h-4 w-4" />
            New Admission
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {([
          { label: 'Total This Year',  value: totalThisYear,  icon: Users,         color: '#4f46e5', bg: '#eef2ff' },
          { label: 'This Month',       value: totalThisMonth, icon: CalendarDays,  color: '#0891b2', bg: '#e0f2fe' },
          { label: 'Boys Admitted',    value: totalBoys,      icon: UserRound,     color: '#2563eb', bg: '#eff6ff' },
          { label: 'Girls Admitted',   value: totalGirls,     icon: UserRound,     color: '#db2777', bg: '#fdf2f8' },
        ] as const).map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 px-4 py-3 flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: bg }}>
              <Icon className="h-4 w-4" style={{ color }} />
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white">{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-1.5">
        <div className="flex gap-1">
          {([
            { key: 'admissions',    label: 'Recent Admissions',   count: admissions.length,    icon: GraduationCap },
            { key: 'preregistered', label: 'Pre-Registered',      count: preRegistered.length, icon: ClipboardList },
          ] as const).map(({ key, label, count, icon: Icon }) => (
            <button
              key={key}
              onClick={() => { setActiveTab(key); setPage(1); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all flex-1 justify-center ${
                activeTab === key ? 'text-white shadow-sm' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
              }`}
              style={activeTab === key ? { background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' } : {}}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
              <span className={`text-xs px-1.5 py-0.5 rounded-full font-semibold ${
                activeTab === key ? 'bg-white/20 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
              }`}>
                {count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-wrap gap-3 items-center">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={activeTab === 'admissions' ? 'Name, enrollment, father, mobile…' : 'Name, pre-registration no…'}
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {activeTab === 'admissions' && (
            <>
              {/* From date */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 dark:text-gray-500 whitespace-nowrap">From</span>
                <input
                  type="date"
                  value={filterFrom}
                  onChange={e => { setFilterFrom(e.target.value); setPage(1); }}
                  className="px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-200 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 dark:text-gray-500 whitespace-nowrap">To</span>
                <input
                  type="date"
                  value={filterTo}
                  onChange={e => { setFilterTo(e.target.value); setPage(1); }}
                  className="px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-200 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Class */}
              <select
                value={filterClass}
                onChange={e => { setFilterClass(e.target.value); setPage(1); }}
                className="px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-200 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">All Classes</option>
                {classes.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>

              {/* Gender */}
              <select
                value={filterGender}
                onChange={e => { setFilterGender(e.target.value); setPage(1); }}
                className="px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-200 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">All Genders</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </>
          )}

          {hasFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-sm text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              <X className="h-4 w-4" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
          </div>
        ) : pageList.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <GraduationCap className="h-12 w-12 text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-gray-500 dark:text-gray-400 text-sm">
              {activeTab === 'preregistered' ? 'No pre-registered students' : 'No admissions found'}
            </p>
            {activeTab === 'admissions' && (
              <button
                onClick={() => router.push('/dashboard/students/new')}
                className="mt-3 text-sm text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300"
              >
                Record first admission
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Student</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                    {activeTab === 'preregistered' ? 'Pre-Reg No' : 'SR / Enrollment'}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Class</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                    {activeTab === 'preregistered' ? 'Father / Mobile' : 'Admission Date'}
                  </th>
                  {activeTab === 'admissions' && (
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Father / Mobile</th>
                  )}
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Gender</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Status</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                {pageList.map(student => {
                  const si       = STATUS_MAP[student.status] || STATUS_MAP.active;
                  const fullName = [student.first_name, student.last_name].filter(Boolean).join(' ');
                  const isNew    = thisMonth(student.admission_date);

                  return (
                    <tr
                      key={student.id}
                      onClick={() => router.push(`/dashboard/students/${student.id}`)}
                      className="hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors cursor-pointer"
                    >
                      {/* Student */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar photo={student.photo_url} first={student.first_name} last={student.last_name} />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-medium text-gray-900 dark:text-white leading-tight">{fullName}</p>
                              {isNew && activeTab === 'admissions' && (
                                <span className="text-xs px-1.5 py-0.5 rounded-full font-semibold bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">New</span>
                              )}
                            </div>
                            <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{student.academic_year}</p>
                          </div>
                        </div>
                      </td>

                      {/* SR/Enrollment or Pre-Reg No */}
                      <td className="px-4 py-3">
                        {activeTab === 'preregistered' ? (
                          <span className="text-sm font-mono text-gray-700 dark:text-gray-300">
                            {student.pre_registration_no || '—'}
                          </span>
                        ) : (
                          <>
                            <span className="text-sm font-mono text-gray-700 dark:text-gray-300">
                              {student.enrollment_no || '—'}
                            </span>
                            {student.sr_no && (
                              <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">SR: {student.sr_no}</p>
                            )}
                          </>
                        )}
                      </td>

                      {/* Class */}
                      <td className="px-4 py-3">
                        <span className="text-sm text-gray-900 dark:text-white">{student.class_name}</span>
                        {student.section_name && (
                          <span className="text-sm text-gray-500 dark:text-gray-400"> – {student.section_name}</span>
                        )}
                      </td>

                      {/* Admission Date (admissions tab) OR Father/Mobile (pre-reg tab) */}
                      {activeTab === 'preregistered' ? (
                        <td className="px-4 py-3">
                          <p className="text-sm text-gray-900 dark:text-white leading-tight">{student.father_name || '—'}</p>
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{student.father_mobile || student.mobile || ''}</p>
                        </td>
                      ) : (
                        <td className="px-4 py-3">
                          <p className="text-sm text-gray-900 dark:text-white">{fmtDate(student.admission_date)}</p>
                        </td>
                      )}

                      {/* Father/Mobile (admissions tab only) */}
                      {activeTab === 'admissions' && (
                        <td className="px-4 py-3">
                          <p className="text-sm text-gray-900 dark:text-white leading-tight">{student.father_name || '—'}</p>
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{student.father_mobile || student.mobile || ''}</p>
                        </td>
                      )}

                      {/* Gender */}
                      <td className="px-4 py-3">
                        <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${
                          student.gender?.toLowerCase() === 'male'   ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                          student.gender?.toLowerCase() === 'female' ? 'bg-pink-50 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400' :
                          'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400'
                        }`}>
                          {student.gender || '—'}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full whitespace-nowrap" style={{ background: si.bg, color: si.color }}>
                          {si.label}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => router.push(`/dashboard/students/${student.id}`)}
                            className="p-1.5 rounded-lg text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
                            title="View student"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {activeTab === 'preregistered' && (
                            <button
                              onClick={() => router.push(`/dashboard/students/${student.id}/edit`)}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-white hover:opacity-90 transition-all"
                              style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                              title="Convert to admission"
                            >
                              <ArrowUpRight className="h-3.5 w-3.5" />
                              Convert
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="border-t border-gray-100 dark:border-gray-700 px-4 py-3 flex items-center justify-between">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Showing {((safePage - 1) * PER_PAGE) + 1}–{Math.min(safePage * PER_PAGE, activeList.length)} of {activeList.length}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={safePage === 1}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-sm text-gray-700 dark:text-gray-300 px-1 tabular-nums">{safePage} / {totalPages}</span>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={safePage === totalPages}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

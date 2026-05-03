'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import {
  Plus, Search, Upload, X, Loader2,
  ChevronLeft, ChevronRight, ChevronDown,
  Users, UserCheck, User, Eye, Pencil, GraduationCap,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface Student {
  id: number;
  enrollment_no: string;
  sr_no: string;
  first_name: string;
  last_name: string;
  gender: string;
  status: string;
  class_id: number;
  section_id: number;
  class_name: string;
  section_name: string;
  father_name: string;
  father_mobile: string;
  mobile: string;
  photo_url: string;
  academic_year: string;
  school_name: string;
}

interface ClassItem {
  id: number;
  name: string;
  display_order: number;
}

interface SectionItem {
  id: number;
  name: string;
  class_id: number;
}

const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  active:      { label: 'Active',    color: '#059669', bg: '#ecfdf5' },
  inactive:    { label: 'Inactive',  color: '#6b7280', bg: '#f3f4f6' },
  transferred: { label: 'TC Issued', color: '#2563eb', bg: '#eff6ff' },
  passed_out:  { label: 'Detained',  color: '#d97706', bg: '#fffbeb' },
  dropped:     { label: 'Left',      color: '#dc2626', bg: '#fef2f2' },
};

function getDefaultYear() {
  const now  = new Date();
  const year = now.getFullYear();
  const sy   = now.getMonth() >= 3 ? year : year - 1; // April starts new year
  return `${sy}-${String(sy + 1).slice(2)}`;
}

const ACADEMIC_YEARS = Array.from({ length: 11 }, (_, i) => {
  const sy  = 2020 + i;
  const end = String(sy + 1).slice(2);
  return `${sy}-${end}`;
});

function Avatar({ photo, first, last }: { photo?: string; first: string; last?: string }) {
  const initials = `${first?.[0] || ''}${last?.[0] || ''}`.toUpperCase() || '?';
  const palette  = ['#4f46e5', '#7c3aed', '#0891b2', '#059669', '#d97706', '#dc2626'];
  const bg       = palette[(first?.charCodeAt(0) || 0) % palette.length];
  if (photo) {
    return (
      <img
        src={photo}
        alt={first}
        className="h-9 w-9 rounded-full object-cover flex-shrink-0"
      />
    );
  }
  return (
    <div
      className="h-9 w-9 rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold"
      style={{ background: bg }}
    >
      {initials}
    </div>
  );
}

export default function StudentsPage() {
  const router = useRouter();

  const [students,   setStudents]   = useState<Student[]>([]);
  const [classes,    setClasses]    = useState<ClassItem[]>([]);
  const [sections,   setSections]   = useState<SectionItem[]>([]);
  const [schools,    setSchools]    = useState<any[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);

  // Filters
  const [search,        setSearch]        = useState('');
  const [filterClass,   setFilterClass]   = useState('');
  const [filterSection, setFilterSection] = useState('');
  const [filterStatus,  setFilterStatus]  = useState('');
  const [filterYear,    setFilterYear]    = useState(getDefaultYear());
  const [filterSchool,  setFilterSchool]  = useState('');

  // Pagination
  const [page,       setPage]       = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const LIMIT = 20;

  // Per-page stats (counts from current result set using total/page data)
  const [statsActive, setStatsActive] = useState(0);
  const [statsBoys,   setStatsBoys]   = useState(0);
  const [statsGirls,  setStatsGirls]  = useState(0);

  // Status dropdown
  const [statusDropdown,  setStatusDropdown]  = useState<number | null>(null);
  const [changingStatus,  setChangingStatus]  = useState<number | null>(null);

  const searchTimer   = useRef<NodeJS.Timeout>();
  const filterMounted = useRef(false);
  const searchMounted = useRef(false);
  const currentPage   = useRef(1);

  useEffect(() => {
    const u = getUser();
    setCurrentUser(u);
    fetchClasses();
    if (u?.role === 'Super Admin') {
      api.get('/schools').then(r => setSchools(r.data.schools || [])).catch(() => {});
    }
    fetchStudents(1);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Refetch when tab regains focus (e.g. returning from TC page)
  useEffect(() => {
    const handler = () => {
      if (document.visibilityState === 'visible') fetchStudents(currentPage.current);
    };
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Non-search filter changes — skip first render
  useEffect(() => {
    if (!filterMounted.current) { filterMounted.current = true; return; }
    fetchStudents(1);
  }, [filterClass, filterSection, filterStatus, filterYear, filterSchool]); // eslint-disable-line react-hooks/exhaustive-deps

  // Search with 500ms debounce — skip first render
  useEffect(() => {
    if (!searchMounted.current) { searchMounted.current = true; return; }
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => fetchStudents(1), 500);
    return () => clearTimeout(searchTimer.current);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchClasses = async () => {
    try {
      const res = await api.get('/classes');
      setClasses(res.data.classes);
    } catch { /* silent */ }
  };

  const fetchSections = async (classId: string) => {
    if (!classId) { setSections([]); return; }
    try {
      const res = await api.get('/classes/sections', { params: { class_id: classId } });
      setSections(res.data.sections);
    } catch { setSections([]); }
  };

  const fetchStudents = async (p: number) => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page: p, limit: LIMIT };
      if (search)        params.search        = search;
      if (filterClass)   params.class_id      = filterClass;
      if (filterSection) params.section_id    = filterSection;
      if (filterStatus)  params.status        = filterStatus;
      if (filterYear)    params.academic_year = filterYear;
      if (filterSchool)  params.school_id     = filterSchool;

      const res   = await api.get('/students', { params });
      const list: Student[] = res.data?.students || [];
      const total = res.data?.total ?? list.length;
      setStudents(list);
      setPagination({ total, pages: Math.max(1, Math.ceil(total / LIMIT)) });
      setPage(p);
      currentPage.current = p;

      setStatsActive(list.filter(s => s.status === 'active').length);
      setStatsBoys(list.filter(s => s.gender?.toLowerCase() === 'male').length);
      setStatsGirls(list.filter(s => s.gender?.toLowerCase() === 'female').length);
    } catch {
      toast.error('Failed to fetch students');
    } finally {
      setLoading(false);
    }
  };

  const handleClassFilter = (val: string) => {
    setFilterClass(val);
    setFilterSection('');
    if (val) fetchSections(val); else setSections([]);
  };

  const handleStatusChange = async (studentId: number, newStatus: string, name: string) => {
    if (!confirm(`Change status of "${name}" to ${STATUS_MAP[newStatus]?.label}?`)) return;
    setChangingStatus(studentId);
    setStatusDropdown(null);
    try {
      await api.patch(`/students/${studentId}/status`, { status: newStatus });
      toast.success(`Status updated to ${STATUS_MAP[newStatus]?.label}`);
      // Update local state immediately — no full reload needed
      setStudents(prev => prev.map(s => s.id === studentId ? { ...s, status: newStatus } : s));
      // Recalculate active count
      setStatsActive(prev =>
        newStatus === 'active' ? prev + 1 :
        students.find(s => s.id === studentId)?.status === 'active' ? prev - 1 : prev
      );
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    } finally {
      setChangingStatus(null);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setFilterClass('');
    setFilterSection('');
    setFilterStatus('');
    setFilterYear(getDefaultYear());
    setFilterSchool('');
    setSections([]);
  };

  const canCreate = can('students', 'create');
  const canEdit   = can('students', 'edit');
  const hasFilters = !!(search || filterClass || filterSection || filterStatus || filterYear !== getDefaultYear() || filterSchool);

  return (
    <div className="space-y-5">
      <Toaster position="top-right" />

      {/* Click-outside closes status dropdown */}
      {statusDropdown !== null && (
        <div className="fixed inset-0 z-10" onClick={() => setStatusDropdown(null)} />
      )}

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Students</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {pagination.total} student{pagination.total !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canEdit && (
            <button
              disabled
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-gray-400 bg-gray-100 dark:bg-gray-800 dark:text-gray-500 cursor-not-allowed opacity-60"
            >
              <Upload className="h-4 w-4" />
              Import
            </button>
          )}
          {canCreate && (
            <button
              onClick={() => router.push('/dashboard/students/new')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90"
              style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
            >
              <Plus className="h-4 w-4" />
              Add Student
            </button>
          )}
        </div>
      </div>

      {/* ── Stats row ───────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {([
          { label: 'Total Students', value: pagination.total, icon: Users,     color: '#4f46e5', bg: '#eef2ff' },
          { label: 'Active',         value: statsActive,      icon: UserCheck, color: '#059669', bg: '#ecfdf5' },
          { label: 'Boys',           value: statsBoys,        icon: User,      color: '#2563eb', bg: '#eff6ff' },
          { label: 'Girls',          value: statsGirls,       icon: User,      color: '#db2777', bg: '#fdf2f8' },
        ] as const).map(({ label, value, icon: Icon, color, bg }) => (
          <div
            key={label}
            className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 px-4 py-3 flex items-center gap-3"
          >
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: bg }}
            >
              <Icon className="h-4 w-4" style={{ color }} />
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white">{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Filters ─────────────────────────────────────────────────────────── */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-wrap gap-3 items-center">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Name, enrollment no, father name, mobile..."
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* School — Super Admin only */}
          {currentUser?.role === 'Super Admin' && (
            <select
              value={filterSchool}
              onChange={e => setFilterSchool(e.target.value)}
              className="px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-200 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Schools</option>
              {schools.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          )}

          {/* Class */}
          <select
            value={filterClass}
            onChange={e => handleClassFilter(e.target.value)}
            className="px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-200 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Classes</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          {/* Section */}
          <select
            value={filterSection}
            onChange={e => setFilterSection(e.target.value)}
            disabled={!filterClass || sections.length === 0}
            className="px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-200 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <option value="">All Sections</option>
            {sections.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>

          {/* Status */}
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-200 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Status</option>
            {Object.entries(STATUS_MAP).map(([val, { label }]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>

          {/* Academic Year */}
          <select
            value={filterYear}
            onChange={e => setFilterYear(e.target.value)}
            className="px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-200 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Years</option>
            {ACADEMIC_YEARS.map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>

          {/* Clear */}
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-sm text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              <X className="h-4 w-4" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* ── Table ───────────────────────────────────────────────────────────── */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
          </div>
        ) : students.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <GraduationCap className="h-12 w-12 text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-gray-500 dark:text-gray-400 text-sm">No students found</p>
            {canCreate && !hasFilters && (
              <button
                onClick={() => router.push('/dashboard/students/new')}
                className="mt-4 text-sm text-indigo-600 hover:text-indigo-800"
              >
                Add your first student
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                    Student
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                    Enrollment No
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                    Class & Section
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                    Father / Mobile
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                    Gender
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                    Status
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                {students.map(student => {
                  const si       = STATUS_MAP[student.status] || STATUS_MAP.active;
                  const fullName = [student.first_name, student.last_name].filter(Boolean).join(' ');

                  return (
                    <tr
                      key={student.id}
                      onClick={() => router.push(`/dashboard/students/${student.id}`)}
                      className="hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors cursor-pointer"
                    >
                      {/* Photo + Name */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar photo={student.photo_url} first={student.first_name} last={student.last_name} />
                          <div>
                            <p className="text-sm font-medium text-gray-900 dark:text-white leading-tight">
                              {fullName}
                            </p>
                            <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                              {student.academic_year}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Enrollment No */}
                      <td className="px-4 py-3">
                        <span className="text-sm font-mono text-gray-700 dark:text-gray-300">
                          {student.enrollment_no}
                        </span>
                        {student.sr_no && (
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                            SR: {student.sr_no}
                          </p>
                        )}
                      </td>

                      {/* Class & Section */}
                      <td className="px-4 py-3">
                        <span className="text-sm text-gray-900 dark:text-white">
                          {student.class_name}
                        </span>
                        {student.section_name && (
                          <span className="text-sm text-gray-500 dark:text-gray-400">
                            {' '}– {student.section_name}
                          </span>
                        )}
                      </td>

                      {/* Father / Mobile */}
                      <td className="px-4 py-3">
                        <p className="text-sm text-gray-900 dark:text-white leading-tight">
                          {student.father_name || '—'}
                        </p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                          {student.father_mobile || student.mobile || ''}
                        </p>
                      </td>

                      {/* Gender */}
                      <td className="px-4 py-3">
                        <span className="text-sm text-gray-700 dark:text-gray-300 capitalize">
                          {student.gender || '—'}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <span
                          className="text-xs font-medium px-2.5 py-1 rounded-full whitespace-nowrap"
                          style={{ background: si.bg, color: si.color }}
                        >
                          {si.label}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => router.push(`/dashboard/students/${student.id}`)}
                            className="p-1.5 rounded-lg text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
                            title="View"
                          >
                            <Eye className="h-4 w-4" />
                          </button>

                          {canEdit && (
                            <>
                              <button
                                onClick={() => router.push(`/dashboard/students/${student.id}/edit`)}
                                className="p-1.5 rounded-lg text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
                                title="Edit"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>

                              {/* Status change dropdown */}
                              <div className="relative">
                                <button
                                  onClick={() =>
                                    setStatusDropdown(statusDropdown === student.id ? null : student.id)
                                  }
                                  disabled={changingStatus === student.id}
                                  className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                                  title="Change status"
                                >
                                  {changingStatus === student.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4" />
                                  )}
                                </button>

                                {statusDropdown === student.id && (
                                  <div className="absolute right-0 top-9 z-20 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl shadow-lg py-1 min-w-[148px]">
                                    <p className="px-3 pt-1.5 pb-1 text-xs font-semibold text-gray-400 dark:text-gray-500 border-b border-gray-100 dark:border-gray-700 mb-1">
                                      Change Status
                                    </p>
                                    {Object.entries(STATUS_MAP).map(([val, { label }]) => (
                                      <button
                                        key={val}
                                        onClick={() => handleStatusChange(student.id, val, fullName)}
                                        disabled={student.status === val}
                                        className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                                          student.status === val
                                            ? 'text-gray-300 dark:text-gray-600 cursor-default'
                                            : 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700'
                                        }`}
                                      >
                                        {label}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </>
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

        {/* ── Pagination ──────────────────────────────────────────────────────── */}
        {!loading && pagination.pages > 1 && (
          <div className="border-t border-gray-100 dark:border-gray-700 px-4 py-3 flex items-center justify-between">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Showing {((page - 1) * LIMIT) + 1}–{Math.min(page * LIMIT, pagination.total)} of{' '}
              {pagination.total}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => fetchStudents(page - 1)}
                disabled={page === 1}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-sm text-gray-700 dark:text-gray-300 px-1 tabular-nums">
                {page} / {pagination.pages}
              </span>
              <button
                onClick={() => fetchStudents(page + 1)}
                disabled={page === pagination.pages}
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

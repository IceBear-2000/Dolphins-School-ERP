'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import api from '@/lib/api';
import { can } from '@/lib/permissions';
import {
  Plus, Search, X, Loader2, Eye, Printer,
  ChevronLeft, ChevronRight, Scroll,
  CheckCircle2, XCircle, Calendar, FileText,
  BadgeCheck, BadgeX,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface TC {
  id: number;
  tc_no: string;
  issue_date: string;
  reason: string;
  last_class: string;
  last_section: string;
  academic_year: string;
  fees_cleared: boolean;
  conduct: string;
  remarks: string;
  issued_by_name: string;
  school_name: string;
  student_id: number;
  first_name: string;
  last_name: string;
  enrollment_no: string;
  photo: string;
  father_name: string;
  father_mobile: string;
  created_at: string;
}

interface TCDetail extends TC {
  dob: string;
  gender: string;
  mother_name: string;
  category: string;
  religion: string;
  aadhar_no: string;
  school_address: string;
  logo_url: string;
  affiliation_board: string;
  affiliation_number: string;
  school_contact: string;
}

interface StudentSearch {
  id: number;
  first_name: string;
  last_name: string;
  enrollment_no: string;
  class_name: string;
  section_name: string;
  academic_year: string;
  photo: string;
  father_name: string;
  status: string;
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

function getDefaultYear() {
  const now = new Date();
  const sy  = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${sy}-${String(sy + 1).slice(2)}`;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

const ACADEMIC_YEARS = Array.from({ length: 11 }, (_, i) => {
  const sy = 2020 + i;
  return `${sy}-${String(sy + 1).slice(2)}`;
});

const REASONS = [
  'Family Shifting',
  'Fee Default',
  'Behaviour',
  'Completed Studies',
  'Admission Elsewhere',
  'Other',
];

const CONDUCT_OPTIONS = ['Excellent', 'Good', 'Satisfactory', 'Poor'];

function fmtDate(d?: string) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function thisMonth(d?: string) {
  if (!d) return false;
  const now = new Date(); const dt = new Date(d);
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

// ─── Print styles (injected into <head> once) ──────────────────────────────────

const PRINT_STYLE = `
@media print {
  body * { visibility: hidden !important; }
  #tc-print-area, #tc-print-area * { visibility: visible !important; }
  #tc-print-area {
    position: fixed !important;
    inset: 0 !important;
    background: white !important;
    padding: 32px 40px !important;
    font-family: Arial, sans-serif !important;
    color: #000 !important;
  }
  .no-print { display: none !important; }
}
`;

// ─── Component ─────────────────────────────────────────────────────────────────

export default function TCPage() {
  const [tcs,     setTcs]     = useState<TC[]>([]);
  const [loading, setLoading] = useState(true);

  // filters
  const [search,   setSearch]   = useState('');
  const [year,     setYear]     = useState(getDefaultYear());
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo,   setDateTo]   = useState('');
  const [page,     setPage]     = useState(1);
  const PER_PAGE = 20;

  // issue modal
  const [showIssue,    setShowIssue]    = useState(false);
  const [issueLoading, setIssueLoading] = useState(false);

  // student search inside modal
  const [studentQuery,   setStudentQuery]   = useState('');
  const [studentResults, setStudentResults] = useState<StudentSearch[]>([]);
  const [studentSearching, setStudentSearching] = useState(false);
  const [selectedStudent,  setSelectedStudent]  = useState<StudentSearch | null>(null);
  const [showDropdown,     setShowDropdown]      = useState(false);
  const studentSearchTimer = useRef<NodeJS.Timeout>();
  const dropdownRef        = useRef<HTMLDivElement>(null);

  // form
  const [form, setForm] = useState({
    issue_date:    todayISO(),
    reason:        'Family Shifting',
    customReason:  '',
    fees_cleared:  false,
    conduct:       'Good',
    remarks:       '',
    academic_year: getDefaultYear(),
  });

  // view modal
  const [viewTC,       setViewTC]       = useState<TCDetail | null>(null);
  const [viewLoading,  setViewLoading]  = useState(false);
  const [showView,     setShowView]     = useState(false);

  // print style injection
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = PRINT_STYLE;
    document.head.appendChild(style);
    return () => { document.head.removeChild(style); };
  }, []);

  // close student dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ── fetch TCs ──────────────────────────────────────────────────────────────

  const fetchTCs = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (year)   params.academic_year = year;
      if (search) params.search        = search;
      const res = await api.get('/tc', { params });
      setTcs(res.data.tcs ?? []);
      setPage(1);
    } catch {
      toast.error('Failed to load TCs');
    } finally {
      setLoading(false);
    }
  }, [year, search]);

  useEffect(() => { fetchTCs(); }, [fetchTCs]);

  // ── student search (debounced) ─────────────────────────────────────────────

  const searchStudents = (q: string) => {
    setStudentQuery(q);
    setSelectedStudent(null);
    setShowDropdown(true);
    clearTimeout(studentSearchTimer.current);
    if (!q.trim()) { setStudentResults([]); return; }
    studentSearchTimer.current = setTimeout(async () => {
      setStudentSearching(true);
      try {
        const res = await api.get('/students', { params: { search: q, limit: 10, page: 1, academic_year: form.academic_year } });
        setStudentResults(res.data.students ?? []);
      } catch {
        setStudentResults([]);
      } finally {
        setStudentSearching(false);
      }
    }, 350);
  };

  const selectStudent = (s: StudentSearch) => {
    setSelectedStudent(s);
    setStudentQuery(`${s.first_name} ${s.last_name} (${s.enrollment_no})`);
    setShowDropdown(false);
    setForm(f => ({ ...f, academic_year: s.academic_year || f.academic_year }));
  };

  // ── issue TC ──────────────────────────────────────────────────────────────

  const handleIssue = async () => {
    if (!selectedStudent) return toast.error('Please select a student');
    if (!form.issue_date)  return toast.error('Issue date is required');
    const reason = form.reason === 'Other' ? form.customReason : form.reason;
    if (!reason) return toast.error('Please enter reason for leaving');

    setIssueLoading(true);
    try {
      await api.post('/tc', {
        student_id:    selectedStudent.id,
        issue_date:    form.issue_date,
        reason,
        fees_cleared:  form.fees_cleared,
        conduct:       form.conduct,
        remarks:       form.remarks,
        academic_year: form.academic_year,
      });
      toast.success('TC issued successfully!');
      setShowIssue(false);
      resetForm();
      fetchTCs();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to issue TC');
    } finally {
      setIssueLoading(false);
    }
  };

  const resetForm = () => {
    setSelectedStudent(null);
    setStudentQuery('');
    setStudentResults([]);
    setForm({
      issue_date:    todayISO(),
      reason:        'Family Shifting',
      customReason:  '',
      fees_cleared:  false,
      conduct:       'Good',
      remarks:       '',
      academic_year: getDefaultYear(),
    });
  };

  // ── view TC ───────────────────────────────────────────────────────────────

  const handleView = async (tc: TC) => {
    setShowView(true);
    setViewTC(null);
    setViewLoading(true);
    try {
      const res = await api.get(`/tc/${tc.id}`);
      setViewTC(res.data.tc);
    } catch {
      toast.error('Failed to load TC details');
      setShowView(false);
    } finally {
      setViewLoading(false);
    }
  };

  const handlePrint = () => window.print();

  // ── stats ─────────────────────────────────────────────────────────────────

  const totalCount      = tcs.length;
  const thisMonthCount  = tcs.filter(t => thisMonth(t.issue_date)).length;
  const feesCleared     = tcs.filter(t => t.fees_cleared).length;
  const feesPending     = tcs.filter(t => !t.fees_cleared).length;

  const canCreate       = can('tc', 'create');

  // ── client-side filter + paginate ─────────────────────────────────────────

  const filtered = tcs.filter(tc => {
    if (dateFrom && tc.issue_date < dateFrom) return false;
    if (dateTo   && tc.issue_date > dateTo)   return false;
    return true;
  });

  const totalPages  = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated   = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  // ── render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Transfer Certificates</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Issue and manage student TCs</p>
        </div>
        {canCreate && (
          <button
            onClick={() => { resetForm(); setShowIssue(true); }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white shadow-sm transition-all hover:opacity-90 active:scale-95"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
          >
            <Plus className="h-4 w-4" />
            Issue TC
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total TCs Issued', value: totalCount,     icon: Scroll,       color: '#4f46e5', bg: '#eef2ff' },
          { label: 'This Month',       value: thisMonthCount, icon: Calendar,     color: '#0891b2', bg: '#e0f2fe' },
          { label: 'Fees Cleared',     value: feesCleared,    icon: CheckCircle2, color: '#059669', bg: '#ecfdf5' },
          { label: 'Fees Pending',     value: feesPending,    icon: XCircle,      color: '#dc2626', bg: '#fef2f2' },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-100 dark:border-gray-800 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">{label}</p>
              <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: bg }}>
                <Icon className="h-4 w-4" style={{ color }} />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm p-4">
        <div className="flex flex-wrap gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name, TC no, enrollment..."
              className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2">
                <X className="h-4 w-4 text-gray-400 hover:text-gray-600" />
              </button>
            )}
          </div>

          {/* Academic Year */}
          <select
            value={year}
            onChange={e => setYear(e.target.value)}
            className="px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Years</option>
            {ACADEMIC_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>

          {/* Date from */}
          <input
            type="date"
            value={dateFrom}
            onChange={e => setDateFrom(e.target.value)}
            className="px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          {/* Date to */}
          <input
            type="date"
            value={dateTo}
            onChange={e => setDateTo(e.target.value)}
            className="px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          {(dateFrom || dateTo) && (
            <button
              onClick={() => { setDateFrom(''); setDateTo(''); }}
              className="px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
          </div>
        ) : paginated.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Scroll className="h-10 w-10 text-gray-200 dark:text-gray-700 mb-3" />
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">No transfer certificates found</p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Issue a TC using the button above</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                    {['TC No', 'Student', 'Class', 'Issue Date', 'Reason', 'Fees', 'Conduct', 'Issued By', 'Actions'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {paginated.map(tc => (
                    <tr key={tc.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                      {/* TC No */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300">
                          <FileText className="h-3 w-3" />
                          {tc.tc_no}
                        </span>
                      </td>

                      {/* Student */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3 min-w-[180px]">
                          <Avatar photo={tc.photo} first={tc.first_name} last={tc.last_name} />
                          <div>
                            <p className="font-medium text-gray-900 dark:text-white">{tc.first_name} {tc.last_name}</p>
                            <p className="text-xs text-gray-400 dark:text-gray-500">{tc.enrollment_no}</p>
                          </div>
                        </div>
                      </td>

                      {/* Class */}
                      <td className="px-4 py-3 whitespace-nowrap text-gray-700 dark:text-gray-300">
                        {tc.last_class}{tc.last_section ? ` – ${tc.last_section}` : ''}
                      </td>

                      {/* Issue Date */}
                      <td className="px-4 py-3 whitespace-nowrap text-gray-700 dark:text-gray-300">
                        <div className="flex flex-col">
                          <span>{fmtDate(tc.issue_date)}</span>
                          {thisMonth(tc.issue_date) && (
                            <span className="text-[10px] font-semibold text-indigo-500 mt-0.5">New</span>
                          )}
                        </div>
                      </td>

                      {/* Reason */}
                      <td className="px-4 py-3 max-w-[140px]">
                        <span className="truncate block text-gray-600 dark:text-gray-400 text-xs" title={tc.reason}>
                          {tc.reason || '—'}
                        </span>
                      </td>

                      {/* Fees */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        {tc.fees_cleared ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400">
                            <BadgeCheck className="h-3 w-3" /> Yes
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
                            <BadgeX className="h-3 w-3" /> Pending
                          </span>
                        )}
                      </td>

                      {/* Conduct */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          tc.conduct === 'Excellent'    ? 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300' :
                          tc.conduct === 'Good'         ? 'bg-green-50  dark:bg-green-900/20  text-green-700  dark:text-green-300'  :
                          tc.conduct === 'Satisfactory' ? 'bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-300' :
                                                          'bg-red-50    dark:bg-red-900/20    text-red-700    dark:text-red-300'
                        }`}>
                          {tc.conduct}
                        </span>
                      </td>

                      {/* Issued By */}
                      <td className="px-4 py-3 whitespace-nowrap text-gray-500 dark:text-gray-400 text-xs">
                        {tc.issued_by_name || '—'}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleView(tc)}
                            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" /> View
                          </button>
                          <button
                            onClick={async () => { await handleView(tc); setTimeout(handlePrint, 400); }}
                            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                          >
                            <Printer className="h-3.5 w-3.5" /> Print
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-800">
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Showing {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, filtered.length)} of {filtered.length}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const pg = totalPages <= 5 ? i + 1 :
                               page <= 3       ? i + 1 :
                               page >= totalPages - 2 ? totalPages - 4 + i :
                               page - 2 + i;
                    return (
                      <button
                        key={pg}
                        onClick={() => setPage(pg)}
                        className={`h-7 w-7 rounded-lg text-xs font-medium transition-colors ${
                          pg === page
                            ? 'text-white'
                            : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                        }`}
                        style={pg === page ? { background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' } : {}}
                      >
                        {pg}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Issue TC Modal ─────────────────────────────────────────────────────── */}
      {showIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800 sticky top-0 bg-white dark:bg-gray-900 z-10">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}>
                  <Scroll className="h-4 w-4 text-white" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">Issue Transfer Certificate</h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Fill in the details below</p>
                </div>
              </div>
              <button onClick={() => setShowIssue(false)} className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                <X className="h-4 w-4 text-gray-500 dark:text-gray-400" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Student Search */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Student <span className="text-red-500">*</span>
                </label>
                <div className="relative" ref={dropdownRef}>
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                  <input
                    value={studentQuery}
                    onChange={e => searchStudents(e.target.value)}
                    onFocus={() => studentResults.length > 0 && setShowDropdown(true)}
                    placeholder="Search by name or enrollment no..."
                    className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {showDropdown && (studentSearching || studentResults.length > 0) && (
                    <div className="absolute z-20 top-full mt-1 w-full bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-lg max-h-52 overflow-y-auto">
                      {studentSearching ? (
                        <div className="flex items-center justify-center py-6">
                          <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
                        </div>
                      ) : studentResults.length === 0 ? (
                        <p className="text-sm text-gray-400 text-center py-4">No students found</p>
                      ) : (
                        studentResults.map(s => (
                          <button
                            key={s.id}
                            onClick={() => selectStudent(s)}
                            className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-left"
                          >
                            <Avatar photo={s.photo} first={s.first_name} last={s.last_name} />
                            <div>
                              <p className="text-sm font-medium text-gray-900 dark:text-white">{s.first_name} {s.last_name}</p>
                              <p className="text-xs text-gray-400">{s.enrollment_no} • {s.class_name} {s.section_name}</p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Selected student info card */}
                {selectedStudent && (
                  <div className="mt-2 p-3 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800 flex items-center gap-3">
                    <Avatar photo={selectedStudent.photo} first={selectedStudent.first_name} last={selectedStudent.last_name} />
                    <div>
                      <p className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">{selectedStudent.first_name} {selectedStudent.last_name}</p>
                      <p className="text-xs text-indigo-600 dark:text-indigo-400">{selectedStudent.enrollment_no} • Class {selectedStudent.class_name} {selectedStudent.section_name}</p>
                    </div>
                    <button onClick={() => { setSelectedStudent(null); setStudentQuery(''); }} className="ml-auto p-1 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors">
                      <X className="h-3.5 w-3.5 text-indigo-500" />
                    </button>
                  </div>
                )}
              </div>

              {/* Issue Date */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Issue Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={form.issue_date}
                  onChange={e => setForm(f => ({ ...f, issue_date: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Academic Year */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Academic Year</label>
                <select
                  value={form.academic_year}
                  onChange={e => setForm(f => ({ ...f, academic_year: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {ACADEMIC_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>

              {/* Reason */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Reason for Leaving <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.reason}
                  onChange={e => setForm(f => ({ ...f, reason: e.target.value, customReason: '' }))}
                  className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                {form.reason === 'Other' && (
                  <input
                    value={form.customReason}
                    onChange={e => setForm(f => ({ ...f, customReason: e.target.value }))}
                    placeholder="Specify reason..."
                    className="mt-2 w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                )}
              </div>

              {/* Fees Cleared toggle */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Fees Cleared</label>
                <div className="flex gap-3">
                  {[true, false].map(val => (
                    <button
                      key={String(val)}
                      onClick={() => setForm(f => ({ ...f, fees_cleared: val }))}
                      className={`flex-1 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all ${
                        form.fees_cleared === val
                          ? val
                            ? 'border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400'
                            : 'border-red-400 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400'
                          : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600'
                      }`}
                    >
                      {val ? '✓ Yes' : '✗ No'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Conduct */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Conduct</label>
                <div className="grid grid-cols-2 gap-2">
                  {CONDUCT_OPTIONS.map(c => (
                    <button
                      key={c}
                      onClick={() => setForm(f => ({ ...f, conduct: c }))}
                      className={`py-2 rounded-xl text-sm font-medium border-2 transition-all ${
                        form.conduct === c
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400'
                          : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-gray-300'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              {/* Remarks */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Remarks</label>
                <textarea
                  value={form.remarks}
                  onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))}
                  rows={3}
                  placeholder="Any additional remarks..."
                  className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="flex gap-3 px-6 py-4 border-t border-gray-100 dark:border-gray-800 sticky bottom-0 bg-white dark:bg-gray-900">
              <button
                onClick={() => setShowIssue(false)}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleIssue}
                disabled={issueLoading}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60 transition-all hover:opacity-90 flex items-center justify-center gap-2"
                style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
              >
                {issueLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scroll className="h-4 w-4" />}
                {issueLoading ? 'Issuing...' : 'Issue TC'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── View / Print TC Modal ──────────────────────────────────────────────── */}
      {showView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto no-print">
            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800 sticky top-0 bg-white dark:bg-gray-900 z-10 no-print">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Transfer Certificate</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  <Printer className="h-4 w-4" /> Print
                </button>
                <button
                  onClick={() => setShowView(false)}
                  className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  <X className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                </button>
              </div>
            </div>

            {viewLoading ? (
              <div className="flex items-center justify-center py-24">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
              </div>
            ) : viewTC ? (
              /* ─── TC Print Area ─── */
              <div id="tc-print-area" className="p-8 bg-white dark:bg-gray-900">

                {/* School Header */}
                <div className="text-center mb-6 pb-6 border-b-2 border-gray-800 dark:border-gray-200">
                  {viewTC.logo_url && (
                    <img src={viewTC.logo_url} alt="School logo" className="h-16 mx-auto mb-3 object-contain" />
                  )}
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-white uppercase tracking-wide">
                    {viewTC.school_name}
                  </h1>
                  {viewTC.school_address && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{viewTC.school_address}</p>
                  )}
                  {(viewTC.affiliation_board || viewTC.affiliation_number) && (
                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
                      {viewTC.affiliation_board}{viewTC.affiliation_number ? ` | Affil. No: ${viewTC.affiliation_number}` : ''}
                    </p>
                  )}
                  {viewTC.school_contact && (
                    <p className="text-xs text-gray-500 dark:text-gray-500">Phone: {viewTC.school_contact}</p>
                  )}
                </div>

                {/* TC Title */}
                <h2 className="text-xl font-bold text-center text-gray-900 dark:text-white uppercase tracking-widest mb-8 underline underline-offset-4">
                  Transfer Certificate
                </h2>

                {/* TC Number + Date (top-right row) */}
                <div className="flex justify-between mb-6 text-sm text-gray-700 dark:text-gray-300">
                  <span><strong>TC No:</strong> {viewTC.tc_no}</span>
                  <span><strong>Date of Issue:</strong> {fmtDate(viewTC.issue_date)}</span>
                </div>

                {/* Fields */}
                <div className="space-y-3">
                  {[
                    { label: 'Student Name',             value: `${viewTC.first_name} ${viewTC.last_name}` },
                    { label: 'Father\'s Name',           value: viewTC.father_name },
                    { label: 'Mother\'s Name',           value: viewTC.mother_name },
                    { label: 'Date of Birth',            value: fmtDate(viewTC.dob) },
                    { label: 'Admission / Enrollment No',value: viewTC.enrollment_no },
                    { label: 'Class Last Attended',      value: `${viewTC.last_class}${viewTC.last_section ? ` – ${viewTC.last_section}` : ''}` },
                    { label: 'Academic Year',            value: viewTC.academic_year },
                    { label: 'Gender',                   value: viewTC.gender ? viewTC.gender.charAt(0).toUpperCase() + viewTC.gender.slice(1) : '—' },
                    { label: 'Category',                 value: viewTC.category || '—' },
                    { label: 'Religion',                 value: viewTC.religion || '—' },
                    { label: 'Aadhar No',                value: viewTC.aadhar_no || '—' },
                    { label: 'Conduct',                  value: viewTC.conduct },
                    { label: 'Reason for Leaving',       value: viewTC.reason || '—' },
                    { label: 'Fees Cleared',             value: viewTC.fees_cleared ? 'Yes' : 'No' },
                    { label: 'Remarks',                  value: viewTC.remarks || '—' },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-start gap-2">
                      <span className="w-52 flex-shrink-0 text-sm font-semibold text-gray-700 dark:text-gray-300">{label}</span>
                      <span className="text-sm text-gray-400 dark:text-gray-500 flex-shrink-0">:</span>
                      <span className="text-sm text-gray-900 dark:text-white flex-1 border-b border-dotted border-gray-300 dark:border-gray-600 pb-0.5">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Certification note */}
                <p className="mt-10 text-sm text-gray-600 dark:text-gray-400 italic text-center">
                  Certified that the above information is correct to the best of our knowledge.
                </p>

                {/* Signature area */}
                <div className="mt-10 flex justify-between items-end">
                  <div className="text-center">
                    <div className="h-16 border-b border-gray-400 dark:border-gray-500 w-36 mb-1" />
                    <p className="text-xs text-gray-500 dark:text-gray-400">School Seal</p>
                  </div>
                  <div className="text-center">
                    <div className="h-16 border-b border-gray-400 dark:border-gray-500 w-48 mb-1" />
                    <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">Principal / Authorized Signatory</p>
                  </div>
                </div>

                {/* Footer */}
                <div className="mt-8 pt-4 border-t border-gray-200 dark:border-gray-700 flex justify-between text-xs text-gray-400 dark:text-gray-500">
                  <span>Issued by: {viewTC.issued_by_name || '—'}</span>
                  <span>Generated on: {fmtDate(viewTC.created_at)}</span>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

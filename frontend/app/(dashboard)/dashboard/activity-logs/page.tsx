'use client';

import { useEffect, useRef, useState } from 'react';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import {
  Activity, Search, ChevronLeft,
  ChevronRight, Loader2, AlertCircle,
  User, School, Clock, Monitor, X, ChevronDown, ChevronUp, Check
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface Log {
  id: number;
  action: string;
  module: string;
  ip_address: string;
  created_at: string;
  user_name: string;
  user_email: string;
  user_role: string;
  school_name: string;
  old_data: any;
  new_data: any;
}

/* ─── Searchable Select ─── */
interface SelectItem { id: string | number; label: string; sub?: string; searchExtra?: string; }

function SearchableSelect({
  items, value, onSelect, onClear, placeholder, type = 'user'
}: {
  items: SelectItem[];
  value: SelectItem | null;
  onSelect: (item: SelectItem) => void;
  onClear: () => void;
  placeholder: string;
  type?: 'user' | 'school';
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (open && searchRef.current) searchRef.current.focus();
  }, [open]);

  const filtered = query.length === 0
    ? items
    : items.filter(i => {
        const q = query.toLowerCase();
        return i.label.toLowerCase().includes(q)
          || (i.sub && i.sub.toLowerCase().includes(q))
          || (i.searchExtra && i.searchExtra.toLowerCase().includes(q));
      });

  return (
    <div ref={ref} className="relative">
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 min-w-[140px] justify-between"
      >
        {value
          ? <span className="truncate font-medium text-indigo-600 dark:text-indigo-400 max-w-[110px]">{value.label}</span>
          : <span className="text-gray-400">{placeholder}</span>
        }
        <div className="flex items-center gap-0.5 flex-shrink-0">
          {value && (
            <span
              onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); onClear(); setQuery(''); }}
              className="p-0.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              <X className="h-3.5 w-3.5 text-gray-400" />
            </span>
          )}
          <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="absolute top-full mt-1 left-0 w-64 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg z-50">
          {/* Search input */}
          <div className="p-2 border-b border-gray-100 dark:border-gray-800">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400 pointer-events-none" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search..."
                className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 placeholder-gray-400 dark:placeholder-gray-500"
              />
            </div>
          </div>

          {/* Options list */}
          <div className="max-h-56 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-4 py-3 text-xs text-gray-400">No results found</div>
            ) : (
              filtered.map(item => (
                <button
                  key={item.id}
                  onMouseDown={(e) => { e.preventDefault(); onSelect(item); setQuery(''); setOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-left"
                >
                  {type === 'user' ? (
                    <div className="h-7 w-7 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                      style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}>
                      {item.label.charAt(0).toUpperCase()}
                    </div>
                  ) : (
                    <div className="h-7 w-7 rounded-full flex items-center justify-center bg-violet-100 dark:bg-violet-900/30 flex-shrink-0">
                      <School className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-medium truncate ${value?.id === item.id ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-900 dark:text-white'}`}>
                      {item.label}
                    </p>
                    {item.sub && <p className="text-xs text-gray-400 truncate">{item.sub}</p>}
                  </div>
                  {value?.id === item.id && (
                    <Check className="h-4 w-4 text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Diff View ─── */
const SKIP_FIELDS = new Set(['id', 'created_at', 'updated_at', 'password']);

function toTitleCase(key: string) {
  return key.replace(/_/g, ' ').replace(/\bid\b/gi, 'ID').replace(/\b\w/g, c => c.toUpperCase());
}
function formatValue(val: any): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  return String(val);
}

function DiffView({ old_data, new_data }: { old_data: any; new_data: any }) {
  const [showAll, setShowAll] = useState(false);
  const MAX = 5;

  if (!new_data && old_data) {
    return (
      <div className="px-5 pb-4">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
          <span className="text-xs font-medium text-red-600 dark:text-red-400">Deleted</span>
        </div>
      </div>
    );
  }

  if (!old_data && new_data) {
    const entries = Object.entries(new_data).filter(([k]) => !SKIP_FIELDS.has(k));
    const visible = showAll ? entries : entries.slice(0, MAX);
    return (
      <div className="px-5 pb-4 space-y-1.5">
        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2">Created with:</p>
        {visible.map(([k, v]) => (
          <div key={k} className="flex items-start gap-2 text-xs">
            <span className="text-gray-500 dark:text-gray-400 min-w-[110px] flex-shrink-0">{toTitleCase(k)}:</span>
            <span className="text-green-600 dark:text-green-400 font-medium break-all">{formatValue(v)}</span>
          </div>
        ))}
        {entries.length > MAX && (
          <button onClick={() => setShowAll(s => !s)} className="flex items-center gap-1 text-xs text-indigo-500 hover:text-indigo-700 mt-1">
            {showAll ? <><ChevronUp className="h-3 w-3" />Show less</> : <><ChevronDown className="h-3 w-3" />+{entries.length - MAX} more</>}
          </button>
        )}
      </div>
    );
  }

  if (old_data && new_data) {
    const allKeys = Array.from(new Set([...Object.keys(old_data), ...Object.keys(new_data)])).filter(k => !SKIP_FIELDS.has(k));
    const changed = allKeys.filter(k => String(old_data[k]) !== String(new_data[k]));
    if (changed.length === 0) return null;
    const visible = showAll ? changed : changed.slice(0, MAX);
    return (
      <div className="px-5 pb-4 space-y-1.5">
        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2">Changes:</p>
        {visible.map(k => (
          <div key={k} className="flex items-start gap-2 text-xs">
            <span className="text-gray-500 dark:text-gray-400 min-w-[110px] flex-shrink-0">{toTitleCase(k)}:</span>
            <span className="text-red-500 dark:text-red-400 line-through mr-1 break-all">{formatValue(old_data[k])}</span>
            <span className="text-gray-400">→</span>
            <span className="text-green-600 dark:text-green-400 font-medium ml-1 break-all">{formatValue(new_data[k])}</span>
          </div>
        ))}
        {changed.length > MAX && (
          <button onClick={() => setShowAll(s => !s)} className="flex items-center gap-1 text-xs text-indigo-500 hover:text-indigo-700 mt-1">
            {showAll ? <><ChevronUp className="h-3 w-3" />Show less</> : <><ChevronDown className="h-3 w-3" />+{changed.length - MAX} more</>}
          </button>
        )}
      </div>
    );
  }

  return null;
}

/* ─── Main Page ─── */
export default function ActivityLogsPage() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [filters, setFilters] = useState({ search: '', module: '' });
  const [selectedUser, setSelectedUser] = useState<SelectItem | null>(null);
  const [selectedSchool, setSelectedSchool] = useState<SelectItem | null>(null);

  const [schools, setSchools] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [expandedLog, setExpandedLog] = useState<number | null>(null);
  const limit = 20;

  const isFirstRender = useRef(true);
  const prevSearchRef = useRef('');

  useEffect(() => {
    const u = getUser();
    setCurrentUser(u);
    const isSA = u?.role === 'Super Admin';
    Promise.all([
      isSA ? api.get('/schools').catch(() => ({ data: { schools: [] } })) : Promise.resolve({ data: { schools: [] } }),
      api.get('/users').catch(() => ({ data: { users: [] } }))
    ]).then(([schoolRes, userRes]: any) => {
      setSchools(schoolRes.data.schools ?? []);
      setUsers(userRes.data.users ?? []);
    });
    fetchLogs(1, u);
  }, []);

  const fetchLogs = async (p: number, userOverride?: any) => {
    const activeUser = userOverride ?? currentUser;
    setLoading(true);
    try {
      const params: any = { page: p, limit };
      if (filters.module) params.module = filters.module;
      if (filters.search) params.action = filters.search;
      if (selectedUser) params.user_id = selectedUser.id;
      if (activeUser?.role === 'Super Admin' && selectedSchool) {
        params.school_id = selectedSchool.id;
      }
      const res = await api.get('/activity-logs', { params });
      setLogs(res.data.logs);
      setTotal(res.data.total);
      setPage(p);
    } catch {
      toast.error('Failed to fetch activity logs');
    } finally {
      setLoading(false);
    }
  };

  // Auto-apply: 500ms debounce when search text changes, immediate for dropdowns
  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    const delay = filters.search !== prevSearchRef.current ? 500 : 0;
    prevSearchRef.current = filters.search;
    const timer = setTimeout(() => fetchLogs(1), delay);
    return () => clearTimeout(timer);
  }, [filters.search, filters.module, selectedUser, selectedSchool]);

  const handleClear = () => {
    setFilters({ search: '', module: '' });
    setSelectedUser(null);
    setSelectedSchool(null);
  };

  const hasFilters = filters.search || filters.module || selectedUser || selectedSchool;
  const totalPages = Math.ceil(total / limit);
  const isSuperAdmin = currentUser?.role === 'Super Admin';

  const userItems: SelectItem[] = users.map(u => ({
    id: u.id,
    label: u.name,
    sub: u.role_name,
    searchExtra: [u.email, u.mobile].filter(Boolean).join(' '),
  }));
  const schoolItems: SelectItem[] = schools.map(s => ({
    id: s.id,
    label: s.name,
    sub: s.city,
    searchExtra: s.city,
  }));

  const actionColor = (action: string) => {
    if (action.includes('CREATE') || action.includes('LOGIN')) return { bg: '#ecfdf5', color: '#059669' };
    if (action.includes('UPDATE') || action.includes('EDIT')) return { bg: '#eff6ff', color: '#3b82f6' };
    if (action.includes('DELETE') || action.includes('SUSPEND')) return { bg: '#fef2f2', color: '#dc2626' };
    if (action.includes('ACTIVATE') || action.includes('APPROVED')) return { bg: '#f0fdf4', color: '#16a34a' };
    return { bg: '#f3f4f6', color: '#6b7280' };
  };

  const moduleIcon = (module: string) => {
    switch (module) {
      case 'auth': return '🔐';
      case 'users': return '👤';
      case 'schools': return '🏫';
      case 'roles': return '🛡️';
      case 'permissions': return '🔑';
      default: return '📋';
    }
  };

  const modules = ['auth', 'users', 'schools', 'roles', 'permissions'];

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Activity Logs</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{total} total records</p>
        </div>
        <div className="h-10 w-10 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}>
          <Activity className="h-5 w-5 text-white" />
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-4">
        <div className="flex flex-wrap gap-2.5 items-center">

          {/* Action search */}
          <div className="relative flex-1 min-w-40">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search actions..."
              value={filters.search}
              onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))}
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Module */}
          <select
            value={filters.module}
            onChange={(e) => setFilters(f => ({ ...f, module: e.target.value }))}
            className="px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-800"
          >
            <option value="">All Modules</option>
            {modules.map(m => <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>)}
          </select>

          {/* User searchable */}
          <SearchableSelect
            items={userItems}
            value={selectedUser}
            onSelect={setSelectedUser}
            onClear={() => setSelectedUser(null)}
            placeholder="All Users"
            type="user"
          />

          {/* School searchable — Super Admin only */}
          {isSuperAdmin && (
            <SearchableSelect
              items={schoolItems}
              value={selectedSchool}
              onSelect={setSelectedSchool}
              onClear={() => setSelectedSchool(null)}
              placeholder="All Schools"
              type="school"
            />
          )}

          {/* Clear */}
          {hasFilters && (
            <button
              onClick={handleClear}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        </div>
      )}

      {/* Empty */}
      {!loading && logs.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20">
          <AlertCircle className="h-10 w-10 text-gray-300 mb-3" />
          <p className="text-gray-500 dark:text-gray-400 text-sm">No activity logs found</p>
        </div>
      )}

      {/* Logs */}
      {!loading && logs.length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden">
          <div className="divide-y divide-gray-50 dark:divide-gray-800">
            {logs.map((log) => {
              const ac = actionColor(log.action);
              const isExpanded = expandedLog === log.id;
              const hasDetail = log.old_data || log.new_data;
              return (
                <div key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  <div
                    className={`flex items-center gap-4 px-5 py-4 ${hasDetail ? 'cursor-pointer' : ''}`}
                    onClick={() => hasDetail && setExpandedLog(isExpanded ? null : log.id)}
                  >
                    <div className="text-xl flex-shrink-0 w-8 text-center">{moduleIcon(log.module)}</div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full" style={{ background: ac.bg, color: ac.color }}>
                          {log.action}
                        </span>
                        <span className="text-xs text-gray-400 dark:text-gray-500">{log.module}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                        <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                          <User className="h-3 w-3" />
                          {log.user_name || 'System'} ({log.user_role || 'N/A'})
                        </div>
                        {log.school_name && (
                          <div className="flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500">
                            <School className="h-3 w-3" />
                            {log.school_name}
                          </div>
                        )}
                        {log.ip_address && (
                          <div className="flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500">
                            <Monitor className="h-3 w-3" />
                            {log.ip_address}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <div className="flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500">
                        <Clock className="h-3 w-3" />
                        {new Date(log.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </div>
                      {hasDetail && (
                        isExpanded
                          ? <ChevronUp className="h-3.5 w-3.5 text-gray-400" />
                          : <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
                      )}
                    </div>
                  </div>

                  {isExpanded && hasDetail && (
                    <DiffView old_data={log.old_data} new_data={log.new_data} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Page {page} of {totalPages} — {total} total records
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => fetchLogs(page - 1)}
              disabled={page === 1}
              className="flex items-center gap-1 px-3 py-2 rounded-xl text-sm border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            <button
              onClick={() => fetchLogs(page + 1)}
              disabled={page === totalPages}
              className="flex items-center gap-1 px-3 py-2 rounded-xl text-sm border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

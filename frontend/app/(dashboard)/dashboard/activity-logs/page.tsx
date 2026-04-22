'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import {
  Activity, Search, Filter, ChevronLeft,
  ChevronRight, Loader2, AlertCircle,
  User, School, Clock, Monitor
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

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [filters, setFilters] = useState({
    search: '',
    module: '',
    school_id: ''
  });
  const [schools, setSchools] = useState<any[]>([]);
  const [expandedLog, setExpandedLog] = useState<number | null>(null);
  const limit = 20;

  useEffect(() => {
    const u = getUser();
    setCurrentUser(u);
    if (u?.role === 'Super Admin') fetchSchools();
    fetchLogs(1);
  }, []);

  const fetchSchools = async () => {
    try {
      const res = await api.get('/schools');
      setSchools(res.data.schools);
    } catch {}
  };

  const fetchLogs = async (p: number) => {
    setLoading(true);
    try {
      const params: any = { page: p, limit };
      if (filters.module) params.module = filters.module;
      if (filters.school_id) params.school_id = filters.school_id;
      if (filters.search) params.action = filters.search;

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

  const totalPages = Math.ceil(total / limit);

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
          <h1 className="text-xl font-bold text-gray-900">Activity Logs</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {total} total records
          </p>
        </div>
        <div
          className="h-10 w-10 rounded-xl flex items-center justify-center"
          style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
        >
          <Activity className="h-5 w-5 text-white" />
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-4">
        <div className="flex flex-wrap gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search actions..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Module filter */}
          <select
            value={filters.module}
            onChange={(e) => setFilters({ ...filters, module: e.target.value })}
            className="px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-800"
          >
            <option value="">All Modules</option>
            {modules.map(m => (
              <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>
            ))}
          </select>

          {/* School filter — Super Admin only */}
          {currentUser?.role === 'Super Admin' && (
            <select
              value={filters.school_id}
              onChange={(e) => setFilters({ ...filters, school_id: e.target.value })}
              className="px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-800"
            >
              <option value="">All Schools</option>
              {schools.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          )}

          <button
            onClick={() => fetchLogs(1)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
          >
            <Filter className="h-4 w-4" />
            Apply
          </button>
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
          <p className="text-gray-500 text-sm">No activity logs found</p>
        </div>
      )}

      {/* Logs */}
      {!loading && logs.length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden">
          <div className="divide-y divide-gray-50 dark:divide-gray-800">
            {logs.map((log) => {
              const ac = actionColor(log.action);
              const isExpanded = expandedLog === log.id;
              return (
                <div key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  <div
                    className="flex items-center gap-4 px-5 py-4 cursor-pointer"
                    onClick={() => setExpandedLog(isExpanded ? null : log.id)}
                  >
                    {/* Module icon */}
                    <div className="text-xl flex-shrink-0 w-8 text-center">
                      {moduleIcon(log.module)}
                    </div>

                    {/* Action */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="text-xs font-medium px-2.5 py-1 rounded-full"
                          style={{ background: ac.bg, color: ac.color }}
                        >
                          {log.action}
                        </span>
                        <span className="text-xs text-gray-400">{log.module}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                        <div className="flex items-center gap-1 text-xs text-gray-500">
                          <User className="h-3 w-3" />
                          {log.user_name || 'System'} ({log.user_role || 'N/A'})
                        </div>
                        {log.school_name && (
                          <div className="flex items-center gap-1 text-xs text-gray-400">
                            <School className="h-3 w-3" />
                            {log.school_name}
                          </div>
                        )}
                        {log.ip_address && (
                          <div className="flex items-center gap-1 text-xs text-gray-400">
                            <Monitor className="h-3 w-3" />
                            {log.ip_address}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Time */}
                    <div className="flex items-center gap-1 text-xs text-gray-400 flex-shrink-0">
                      <Clock className="h-3 w-3" />
                      {new Date(log.created_at).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                  </div>

                  {/* Expanded detail */}
                  {isExpanded && (log.old_data || log.new_data) && (
                    <div className="px-5 pb-4 grid sm:grid-cols-2 gap-3">
                      {log.old_data && (
                        <div className="bg-red-50 rounded-xl p-3">
                          <p className="text-xs font-medium text-red-600 mb-2">Before:</p>
                          <pre className="text-xs text-red-700 overflow-auto max-h-32">
                            {JSON.stringify(log.old_data, null, 2)}
                          </pre>
                        </div>
                      )}
                      {log.new_data && (
                        <div className="bg-green-50 rounded-xl p-3">
                          <p className="text-xs font-medium text-green-600 mb-2">After:</p>
                          <pre className="text-xs text-green-700 overflow-auto max-h-32">
                            {JSON.stringify(log.new_data, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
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
          <p className="text-sm text-gray-500">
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
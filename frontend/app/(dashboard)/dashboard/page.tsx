'use client';

import { useEffect, useState } from 'react';
import { getUser } from '@/lib/auth';
import api from '@/lib/api';
import {
  School,
  Users,
  Shield,
  UserCheck,
  TrendingUp,
  Clock,
} from 'lucide-react';

interface Counts {
  schools: number | null;
  totalUsers: number | null;
  activeUsers: number | null;
  roles: number | null;
}

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null);
  const [counts, setCounts] = useState<Counts>({ schools: null, totalUsers: null, activeUsers: null, roles: null });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const u = getUser();
    setUser(u);
    fetchCounts(u);
  }, []);

  const fetchCounts = async (u: any) => {
    try {
      const isSuperAdmin = u?.role === 'Super Admin';

      const [usersRes, rolesRes] = await Promise.all([
        api.get('/users'),
        api.get('/roles'),
      ]);

      const allUsers: any[] = usersRes.data.users ?? [];
      const activeUsers = allUsers.filter((usr: any) => usr.status === 'active').length;

      if (isSuperAdmin) {
        const schoolsRes = await api.get('/schools');
        setCounts({
          schools:     schoolsRes.data.schools?.length ?? 0,
          totalUsers:  allUsers.length,
          activeUsers,
          roles:       rolesRes.data.roles?.length ?? 0,
        });
      } else {
        // Branch Admin — their school is 1, users are scoped by backend
        setCounts({
          schools:     1,
          totalUsers:  allUsers.length,
          activeUsers,
          roles:       rolesRes.data.roles?.length ?? 0,
        });
      }
    } catch {
      // leave nulls — skeleton stays visible
    } finally {
      setLoading(false);
    }
  };

  const stats = [
    { label: 'Total Schools', value: counts.schools,    icon: School,     color: '#4f46e5', bg: '#eef2ff' },
    { label: 'Total Users',   value: counts.totalUsers, icon: Users,      color: '#0891b2', bg: '#ecfeff' },
    { label: 'Active Users',  value: counts.activeUsers,icon: UserCheck,  color: '#059669', bg: '#ecfdf5' },
    { label: 'Active Roles',  value: counts.roles,      icon: Shield,     color: '#7c3aed', bg: '#f5f3ff' },
  ];

  return (
    <div className="space-y-6">

      {/* Welcome */}
      <div
        className="rounded-2xl p-6 text-white"
        style={{ background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)' }}
      >
        <h1 className="text-2xl font-bold">
          Welcome back, {user?.name}!
        </h1>
        <p className="text-indigo-200 mt-1 text-sm">
          {user?.role} — {user?.school_name || 'All Schools'}
        </p>
        <div className="mt-4 flex items-center gap-2 text-indigo-200 text-xs">
          <Clock className="h-3.5 w-3.5" />
          {new Date().toLocaleDateString('en-IN', {
            weekday: 'long', year: 'numeric',
            month: 'long', day: 'numeric'
          })}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-100 dark:border-gray-800 hover:shadow-md transition-shadow duration-200"
          >
            <div className="flex items-center justify-between mb-3">
              <div
                className="h-10 w-10 rounded-xl flex items-center justify-center"
                style={{ background: stat.bg }}
              >
                <stat.icon className="h-5 w-5" style={{ color: stat.color }} />
              </div>
              <TrendingUp className="h-4 w-4 text-green-400" />
            </div>
            {loading ? (
              <div className="h-8 w-16 bg-gray-100 dark:bg-gray-700 rounded-lg animate-pulse my-1" />
            ) : (
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{stat.value ?? '—'}</p>
            )}
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Quick info */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 border border-gray-100 dark:border-gray-800">
        <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-4">System Status</h2>
        <div className="space-y-3">
          {[
            { label: 'Database', status: 'Connected', ok: true },
            { label: 'API Server', status: 'Running', ok: true },
            { label: 'Authentication', status: 'Active', ok: true },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-between py-2 border-b border-gray-50 dark:border-gray-800 last:border-0">
              <span className="text-sm text-gray-600 dark:text-gray-300">{item.label}</span>
              <span
                className="text-xs font-medium px-2.5 py-1 rounded-full"
                style={{
                  background: item.ok ? '#ecfdf5' : '#fef2f2',
                  color: item.ok ? '#059669' : '#dc2626'
                }}
              >
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
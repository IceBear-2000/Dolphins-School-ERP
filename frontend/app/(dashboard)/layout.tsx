'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { getUser, clearAuth, getMustChangePassword } from '@/lib/auth';
import { fetchAndCachePermissions } from '@/lib/permissions';
import api from '@/lib/api';
import {
  LayoutDashboard,
  School,
  Users,
  Shield,
  Key,
  Settings2,
  Settings,
  Activity,
  BookOpen,
  UserCircle,
  LogOut,
  Menu,
  X,
  GraduationCap,
  ChevronDown,
  Bell,
  Trash2,
  LockKeyhole,
  Search,
  Sun,
  Moon,
  UserCheck,
  ClipboardList,
  Scroll,
  CreditCard,
  TrendingUp,
  CalendarCheck,
  IndianRupee,
  Truck,
} from 'lucide-react';
import SearchModal from './components/SearchModal';

/* ─── localStorage read-tracking ─── */
const LS_READS = 'read_notifications';

function getReadIds(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(LS_READS) ?? '[]')); }
  catch { return new Set(); }
}
function addReadId(id: string) {
  const ids = getReadIds(); ids.add(id);
  localStorage.setItem(LS_READS, JSON.stringify([...ids]));
}
function addAllReadIds(ids: string[]) {
  const existing = getReadIds(); ids.forEach(id => existing.add(id));
  localStorage.setItem(LS_READS, JSON.stringify([...existing]));
}

/* ─── types ─── */
interface Notification {
  id: string;
  type: 'delete_request' | 'locked';
  title: string;
  desc: string;
  href: string;
  time?: string;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router   = useRouter();
  const pathname = usePathname();
  const [user, setUser]           = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userPermissions, setUserPermissions] = useState<any[]>([]);
  const [loadingPerms, setLoadingPerms] = useState(true);

  /* nav collapse state */
  const [adminOpen, setAdminOpen] = useState(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem('nav_admin_open');
    return saved === null ? true : saved === 'true';
  });
  const [usersOpen, setUsersOpen] = useState(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem('nav_users_open');
    return saved === null ? true : saved === 'true';
  });
  const [studentOpen, setStudentOpen] = useState(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem('studentMenuOpen');
    return saved === null ? true : saved === 'true';
  });
  const [feeOpen, setFeeOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const saved = localStorage.getItem('nav_fee_open');
    return saved === 'true';
  });

  /* search */
  const [searchOpen, setSearchOpen] = useState(false);

  /* theme */
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const saved = localStorage.getItem('theme') as 'light' | 'dark' | null;
    if (saved) setTheme(saved);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('theme', theme);
  }, [theme]);

  /* notifications */
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [bellOpen, setBellOpen]   = useState(false);
  const bellRef                   = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const u = getUser();
    if (!u) { router.push('/login'); return; }
    if (getMustChangePassword() && pathname !== '/dashboard/change-password') {
      router.push('/dashboard/change-password');
      return;
    }
    setUser(u);
    fetchAndCachePermissions(); // Populate the cache for the 'can' function
    if (u.role !== 'Super Admin') {
      fetchUserPermissions(u.id);
    } else {
      setLoadingPerms(false);
    }
  }, [pathname]);

  const fetchUserPermissions = async (userId: number) => {
    try {
      const res = await api.get(`/permissions/user/${userId}`);
      const allPerms = [
        ...(res.data.role_permissions || []),
        ...(res.data.custom_permissions || [])
      ];
      setUserPermissions(allPerms);
    } catch (err) {
      console.error('Failed to fetch permissions');
    } finally {
      setLoadingPerms(false);
    }
  };

  const hasPermission = (module: string, action = 'view') => {
    if (!user) return false;
    if (user.role === 'Super Admin') return true;
    return userPermissions.some(p => p.module === module && p.action === action);
  };

  const branchAdminDefaultModules = [
    'dashboard', 'school_settings', 'classes', 'students', 'admissions', 'attendance', 'tc', 'id_cards', 'promotions'
  ];

  const canSeeModule = (module: string) => {
    if (!user) return false;
    if (user.role === 'Super Admin') return true;
    if (user.role === 'Branch Admin') {
      // If no custom/role permissions set in DB, show default branch admin pages
      // EXCEPT Users, Roles, Permissions which always require explicit permission
      if (['users', 'roles', 'permissions'].includes(module)) {
        return hasPermission(module, 'view');
      }
      if (userPermissions.length === 0) return branchAdminDefaultModules.includes(module);
      return hasPermission(module, 'view');
    }
    return hasPermission(module, 'view');
  };

  /* fetch on mount + re-fetch on every navigation (picks up server-side changes) */
  useEffect(() => {
    if (!user) return;
    fetchNotifications(user);
  }, [user, pathname]);

  /* 60 s polling */
  useEffect(() => {
    if (!user) return;
    const id = setInterval(() => fetchNotifications(user), 60_000);
    return () => clearInterval(id);
  }, [user]);

  /* listen for manual refresh dispatched by users page after approve/reject/unlock */
  useEffect(() => {
    if (!user) return;
    const handler = () => fetchNotifications(user);
    window.addEventListener('refresh-notifications', handler);
    return () => window.removeEventListener('refresh-notifications', handler);
  }, [user]);

  /* Ctrl+K to open search */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  /* close bell dropdown on outside click */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const fetchNotifications = async (u: any) => {
    const isSuperAdmin = u.role === 'Super Admin';
    const canManage    = isSuperAdmin || u.role === 'Branch Admin';
    if (!canManage) return;

    const items: Notification[] = [];

    try {
      /* locked accounts */
      const usersRes = await api.get('/users');
      const locked: any[] = (usersRes.data.users ?? []).filter(
        (usr: any) => usr.locked_until && new Date(usr.locked_until) > new Date()
      );
      locked.forEach((usr: any) => {
        items.push({
          id:    `locked-${usr.id}`,
          type:  'locked',
          title: 'Account Locked',
          desc:  `${usr.name} is locked out`,
          href:  '/dashboard/users',
          time:  usr.locked_until,
        });
      });

      /* delete requests — Super Admin only */
      if (isSuperAdmin) {
        const delRes = await api.get('/users/delete-requests');
        const reqs: any[] = delRes.data.requests ?? [];
        reqs.forEach((r: any) => {
          items.push({
            id:    `del-${r.id}`,
            type:  'delete_request',
            title: 'Delete Request',
            desc:  `${r.name} — requested by ${r.requested_by_name ?? 'admin'}`,
            href:  '/dashboard/users',
            time:  r.delete_requested_at,
          });
        });
      }
    } catch {
      // silent — don't break layout
    }

    const readIds = getReadIds();
    setNotifications(items.filter(item => !readIds.has(item.id)));
  };

  const toggleAdmin = () => {
    const next = !adminOpen;
    setAdminOpen(next);
    localStorage.setItem('nav_admin_open', String(next));
  };
  const toggleStudent = () => {
    const next = !studentOpen;
    setStudentOpen(next);
    localStorage.setItem('studentMenuOpen', String(next));
  };
  const toggleFee = () => {
    const next = !feeOpen;
    setFeeOpen(next);
    localStorage.setItem('nav_fee_open', String(next));
  };
  const toggleUsers = () => {
    const next = !usersOpen;
    setUsersOpen(next);
    localStorage.setItem('nav_users_open', String(next));
  };
  /* keep submenu open whenever on any users-group route */
  useEffect(() => {
    if (['/dashboard/users', '/dashboard/roles', '/dashboard/permissions'].includes(pathname)) {
      setUsersOpen(true);
    }
    if (pathname.startsWith('/dashboard/fee')) {
      setFeeOpen(true);
    }
  }, [pathname]);

  const handleLogout = () => { clearAuth(); router.push('/login'); };

  if (!user) return null;

  const role            = user.role;
  const isSuperAdmin    = role === 'Super Admin';
  const isBranchAdmin   = role === 'Branch Admin';
  const isTeacher       = role === 'Teacher';
  const canManage       = isSuperAdmin || isBranchAdmin;
  const canStudentMenu  = canManage || isTeacher;
  const isUsersGroupActive = pathname === '/dashboard/users' || pathname === '/dashboard/roles' || pathname === '/dashboard/permissions';

  const NavLink = ({ href, icon: Icon, label, indent }: {
    href: string; icon: React.ElementType; label: string; indent: string;
  }) => {
    const isActive = pathname === href;
    return (
      <Link
        href={href}
        onClick={() => setSidebarOpen(false)}
        className={`flex items-center gap-2.5 py-2 pr-3 rounded-xl text-sm font-medium transition-all duration-150 group ${indent} ${
          isActive ? 'text-white shadow-sm' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'
        }`}
        style={isActive ? { background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' } : {}}
      >
        <Icon className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-gray-400 dark:text-gray-500 group-hover:text-gray-600 dark:group-hover:text-gray-300'}`} />
        {label}
      </Link>
    );
  };

  const unread = notifications.length;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex">

      {/* ── Sidebar ── */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-gray-900 border-r border-gray-100 dark:border-gray-800 shadow-sm flex flex-col transform transition-transform duration-200 lg:translate-x-0 lg:static lg:inset-auto ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>

        {/* Logo */}
        <div className="h-16 flex items-center gap-3 px-6 border-b border-gray-100 dark:border-gray-800">
          <div className="h-8 w-8 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}>
            <GraduationCap className="h-4 w-4 text-white" />
          </div>
          <span className="font-bold text-gray-900 dark:text-white">School ERP</span>
          <button className="ml-auto lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="h-5 w-5 text-gray-400 dark:text-gray-500" />
          </button>
        </div>

        {/* User info */}
        <div className="px-4 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800">
            <div className="h-9 w-9 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0" style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}>
              {user.name?.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{user.name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{user.role}</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto">
          {loadingPerms ? (
            <div className="space-y-4 px-3">
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="h-9 w-full bg-gray-100 dark:bg-gray-800 animate-pulse rounded-xl" />
              ))}
            </div>
          ) : (
            <>
              {(isSuperAdmin || canSeeModule('dashboard') || canSeeModule('schools') || canSeeModule('school_settings') || canSeeModule('activity_logs') || canManage) && (
                <button onClick={toggleAdmin} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-all duration-150">
                  <Settings2 className="h-4 w-4 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                  Admin Settings
                  <ChevronDown className={`h-3.5 w-3.5 ml-auto text-gray-400 dark:text-gray-500 transition-transform duration-200 ${adminOpen ? '' : '-rotate-90'}`} />
                </button>
              )}

              <div className={`overflow-hidden transition-all duration-200 ${adminOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}`}>
                <div className="mt-0.5 space-y-0.5">
                  {(isSuperAdmin || canSeeModule('dashboard')) && <NavLink href="/dashboard" icon={LayoutDashboard} label="Dashboard" indent="pl-6" />}
                  {isSuperAdmin && <NavLink href="/dashboard/schools" icon={School} label="School" indent="pl-6" />}
                  {canSeeModule('school_settings') && <NavLink href="/dashboard/school-settings" icon={Settings}  label="School Settings" indent="pl-6" />}
                  {canSeeModule('activity_logs') && <NavLink href="/dashboard/activity-logs"   icon={Activity} label="Activity Logs"   indent="pl-6" />}

                  {canManage && (
                    <>
                      {/* Users row: Link navigates, chevron only toggles submenu */}
                      {(isSuperAdmin || canSeeModule('users')) && (
                        <div className={`flex items-center rounded-xl text-sm font-medium transition-all duration-150 ${isUsersGroupActive ? 'bg-indigo-50 dark:bg-indigo-900/30' : 'hover:bg-gray-50 dark:hover:bg-gray-800'}`}>
                          <Link
                            href="/dashboard/users"
                            onClick={() => { setUsersOpen(true); setSidebarOpen(false); }}
                            className={`flex items-center gap-2.5 pl-6 py-2 flex-1 min-w-0 ${isUsersGroupActive ? 'text-indigo-700 dark:text-indigo-300' : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'}`}
                          >
                            <Users className={`h-4 w-4 flex-shrink-0 ${isUsersGroupActive ? 'text-indigo-500' : 'text-gray-400 dark:text-gray-500'}`} />
                            Users
                          </Link>
                          <button
                            onClick={toggleUsers}
                            className={`flex-shrink-0 p-2 pr-3 rounded-r-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors ${isUsersGroupActive ? 'text-indigo-400' : 'text-gray-400 dark:text-gray-500'}`}
                            aria-label={usersOpen ? 'Collapse submenu' : 'Expand submenu'}
                          >
                            <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${usersOpen ? '' : '-rotate-90'}`} />
                          </button>
                        </div>
                      )}
                      <div className={`overflow-hidden transition-all duration-200 ${usersOpen ? 'max-h-32 opacity-100' : 'max-h-0 opacity-0'}`}>
                        <div className="mt-0.5 space-y-0.5">
                          {(isSuperAdmin || canSeeModule('roles')) && <NavLink href="/dashboard/roles"       icon={Shield} label="Roles"       indent="pl-10" />}
                          {(isSuperAdmin || canSeeModule('permissions')) && <NavLink       href="/dashboard/permissions" icon={Key}    label="Permissions" indent="pl-10" />}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* ── Student Management ── */}
              {(isSuperAdmin || canSeeModule('classes') || canSeeModule('students') || canSeeModule('attendance') || canSeeModule('admissions') || canSeeModule('tc') || canSeeModule('id_cards') || canSeeModule('promotions')) && (
                <div className="mt-2">
                  <button onClick={toggleStudent} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-all duration-150">
                    <GraduationCap className="h-4 w-4 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                    Student Management
                    <ChevronDown className={`h-3.5 w-3.5 ml-auto text-gray-400 dark:text-gray-500 transition-transform duration-200 ${studentOpen ? '' : '-rotate-90'}`} />
                  </button>

                  <div className={`overflow-hidden transition-all duration-200 ${studentOpen ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'}`}>
                    <div className="mt-0.5 space-y-0.5">
                      {canSeeModule('classes')    && <NavLink href="/dashboard/classes"    icon={BookOpen}      label="Classes & Sections"   indent="pl-6" />}
                      {canSeeModule('students')   && <NavLink href="/dashboard/students"   icon={UserCheck}     label="Students"             indent="pl-6" />}
                      {canSeeModule('attendance') && <NavLink href="/dashboard/attendance" icon={CalendarCheck} label="Attendance"           indent="pl-6" />}
                      {canSeeModule('admissions') && <NavLink href="/dashboard/admissions" icon={ClipboardList} label="Admissions"           indent="pl-6" />}
                      {canSeeModule('tc')         && <NavLink href="/dashboard/tc"         icon={Scroll}        label="Transfer Certificate" indent="pl-6" />}
                      {canSeeModule('id_cards')   && <NavLink href="/dashboard/id-cards"   icon={CreditCard}    label="ID Cards"             indent="pl-6" />}
                      {canSeeModule('promotions') && <NavLink href="/dashboard/promotions" icon={TrendingUp}    label="Promotions"           indent="pl-6" />}
                    </div>
                  </div>
                </div>
              )}

              {/* ── Fee Management ── */}
              {(isSuperAdmin || canSeeModule('fee')) && (
                <div className="mt-2">
                  <button onClick={toggleFee} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-all duration-150">
                    <IndianRupee className="h-4 w-4 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                    Fee Management
                    <ChevronDown className={`h-3.5 w-3.5 ml-auto text-gray-400 dark:text-gray-500 transition-transform duration-200 ${feeOpen ? '' : '-rotate-90'}`} />
                  </button>

                  <div className={`overflow-hidden transition-all duration-200 ${feeOpen ? 'max-h-48 opacity-100' : 'max-h-0 opacity-0'}`}>
                    <div className="mt-0.5 space-y-0.5">
                      <NavLink href="/dashboard/fee/fee-types"        icon={Settings}    label="Fee Types"        indent="pl-6" />
                      <NavLink href="/dashboard/fee/fee-structure"    icon={IndianRupee} label="Fee Structure"    indent="pl-6" />
                      <NavLink href="/dashboard/fee/transport-setup"  icon={Truck}       label="Transport Setup"  indent="pl-6" />
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </nav>

        {/* Profile + Logout */}
        <div className="px-4 py-4 border-t border-gray-100 dark:border-gray-800 space-y-1">
          <div className="flex items-center gap-1">
            <div className="flex-1">
              <NavLink href="/dashboard/profile" icon={UserCircle} label="Profile" indent="px-3" />
            </div>
            <button
              onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
              className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors flex-shrink-0"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark'
                ? <Sun className="h-4 w-4 text-amber-400" />
                : <Moon className="h-4 w-4 text-gray-500 dark:text-gray-400" />
              }
            </button>
          </div>
          <button onClick={handleLogout} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 w-full transition-all duration-150">
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Search modal */}
      {searchOpen && (
        <SearchModal
          onClose={() => setSearchOpen(false)}
          isSuperAdmin={isSuperAdmin}
          canManage={canManage}
        />
      )}

      {/* Mobile overlay */}
      {sidebarOpen && <div className="fixed inset-0 z-40 bg-black/20 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* ── Main content ── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Top bar */}
        <header className="h-16 bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 flex items-center gap-4 px-6 sticky top-0 z-30">
          <button className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="h-5 w-5 text-gray-500 dark:text-gray-400" />
          </button>

          {/* Search trigger */}
          <button
            onClick={() => setSearchOpen(true)}
            className="hidden sm:flex items-center gap-2.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-sm text-gray-400 dark:text-gray-500 hover:border-gray-300 dark:hover:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800 transition-all duration-150 min-w-[200px] lg:min-w-[260px]"
          >
            <Search className="h-4 w-4 flex-shrink-0" />
            <span className="flex-1 text-left">Search...</span>
            <span className="text-[11px] font-medium px-1.5 py-0.5 border border-gray-200 dark:border-gray-600 rounded bg-gray-50 dark:bg-gray-800 text-gray-400 dark:text-gray-500">Ctrl K</span>
          </button>

          <div className="flex-1" />

          {/* Mobile search icon */}
          <button
            onClick={() => setSearchOpen(true)}
            className="sm:hidden p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <Search className="h-5 w-5 text-gray-500 dark:text-gray-400" />
          </button>

          {/* Bell */}
          {canManage && (
            <div ref={bellRef} className="relative">
              <button
                onClick={() => setBellOpen(o => !o)}
                className="relative p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <Bell className={`h-5 w-5 ${unread > 0 ? 'text-indigo-600' : 'text-gray-400'}`} />
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-red-500 flex items-center justify-center text-white text-[10px] font-bold">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </button>

              {/* Dropdown */}
              {bellOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-800 z-50 overflow-hidden">
                  {/* Header */}
                  <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-800">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">
                      Notifications {unread > 0 && <span className="ml-1 text-xs text-gray-400">({unread})</span>}
                    </p>
                    {unread > 0 && (
                      <button
                        onClick={() => { addAllReadIds(notifications.map(n => n.id)); setNotifications([]); setBellOpen(false); }}
                        className="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  {/* List */}
                  <div className="max-h-80 overflow-y-auto divide-y divide-gray-50 dark:divide-gray-800">
                    {notifications.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 text-center">
                        <Bell className="h-8 w-8 text-gray-200 dark:text-gray-700 mb-2" />
                        <p className="text-sm text-gray-400">No new notifications</p>
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.href}
                          onClick={() => {
                            addReadId(n.id);
                            setNotifications(prev => prev.filter(x => x.id !== n.id));
                            setBellOpen(false);
                          }}
                          className="flex items-start gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                        >
                          <div className={`mt-0.5 h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0 ${n.type === 'delete_request' ? 'bg-red-100 dark:bg-red-900/30' : 'bg-amber-100 dark:bg-amber-900/30'}`}>
                            {n.type === 'delete_request'
                              ? <Trash2     className="h-4 w-4 text-red-500" />
                              : <LockKeyhole className="h-4 w-4 text-amber-600" />
                            }
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-900 dark:text-white">{n.title}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{n.desc}</p>
                            {n.time && (
                              <p className="text-[10px] text-gray-400 mt-0.5">
                                {new Date(n.time).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                              </p>
                            )}
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Avatar */}
          <Link href="/dashboard/profile" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-gray-900 dark:text-white">{user.name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{user.school_name || 'All Schools'}</p>
            </div>
            <div className="h-9 w-9 rounded-full flex items-center justify-center text-white text-sm font-bold" style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}>
              {user.name?.charAt(0).toUpperCase()}
            </div>
          </Link>
        </header>

        {/* Page content */}
        <main className="flex-1 p-6">
          {children}
        </main>
      </div>
    </div>
  );
}

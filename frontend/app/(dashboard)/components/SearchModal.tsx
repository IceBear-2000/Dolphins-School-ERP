'use client';

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import {
  Search, X, Loader2, Building2, Users, Shield,
  Clock, ArrowRight, CornerDownLeft,
} from 'lucide-react';

/* ─── types ─── */
interface School { id: number; name: string; city?: string; status?: string; }
interface UserItem { id: number; name: string; email: string; role_name?: string; school_name?: string; }
interface Role { id: number; name: string; is_fixed?: boolean; }

interface FlatItem {
  key: string;
  label: string;
  sub: string;
  badge?: string;
  badgeColor?: string;
  href: string;
  group: 'school' | 'user' | 'role';
}

interface RecentItem { label: string; sub: string; href: string; group: FlatItem['group']; }

const RECENT_KEY = 'search_recent';
const MAX_RECENT = 5;

const saveRecent = (item: RecentItem) => {
  try {
    const prev: RecentItem[] = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    const filtered = prev.filter(r => r.label !== item.label || r.href !== item.href);
    const next = [item, ...filtered].slice(0, MAX_RECENT);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
};

const loadRecent = (): RecentItem[] => {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch { return []; }
};

/* ─── component ─── */
export default function SearchModal({
  onClose,
  isSuperAdmin,
  canManage,
}: {
  onClose: () => void;
  isSuperAdmin: boolean;
  canManage: boolean;
}) {
  const router = useRouter();
  const inputRef  = useRef<HTMLInputElement>(null);
  const listRef   = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const [query, setQuery]       = useState('');
  const [loading, setLoading]   = useState(false);
  const [schools, setSchools]   = useState<School[]>([]);
  const [users, setUsers]       = useState<UserItem[]>([]);
  const [roles, setRoles]       = useState<Role[]>([]);
  const [searched, setSearched] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const [recent, setRecent]     = useState<RecentItem[]>([]);

  /* auto-focus + load recent */
  useEffect(() => {
    inputRef.current?.focus();
    setRecent(loadRecent());
  }, []);

  /* Escape to close */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  /* debounced search */
  const doSearch = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) { setSearched(false); return; }
    setLoading(true);
    try {
      const calls: Promise<any>[] = [
        api.get('/users'),
        api.get('/roles'),
      ];
      if (isSuperAdmin) calls.unshift(api.get('/schools'));

      const results = await Promise.all(calls);

      let schoolData: School[] = [];
      let usersData: UserItem[];
      let rolesData: Role[];

      if (isSuperAdmin) {
        [schoolData, usersData, rolesData] = [
          results[0].data.schools ?? [],
          results[1].data.users ?? [],
          results[2].data.roles ?? [],
        ];
      } else {
        [usersData, rolesData] = [
          results[0].data.users ?? [],
          results[1].data.roles ?? [],
        ];
      }

      const lq = trimmed.toLowerCase();
      setSchools(schoolData.filter(s =>
        s.name?.toLowerCase().includes(lq) || s.city?.toLowerCase().includes(lq)
      ));
      setUsers(usersData.filter(u =>
        u.name?.toLowerCase().includes(lq) ||
        u.email?.toLowerCase().includes(lq) ||
        (u as any).mobile?.toLowerCase().includes(lq)
      ));
      setRoles(rolesData.filter(r => r.name?.toLowerCase().includes(lq)));
    } catch { /* silent */ } finally {
      setLoading(false);
      setSearched(true);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!query.trim()) {
      setSchools([]); setUsers([]); setRoles([]);
      setSearched(false); setSelectedIdx(-1);
      return;
    }
    const t = setTimeout(() => doSearch(query), 300);
    return () => clearTimeout(t);
  }, [query, doSearch]);

  /* flat list for keyboard nav */
  const flatItems = useMemo<FlatItem[]>(() => {
    const items: FlatItem[] = [];
    schools.forEach(s => items.push({
      key: `school-${s.id}`,
      label: s.name,
      sub: s.city || '',
      badge: s.status,
      badgeColor: s.status === 'active' ? '#ecfdf5,#059669' : '#fef2f2,#dc2626',
      href: '/dashboard/schools',
      group: 'school',
    }));
    users.forEach(u => items.push({
      key: `user-${u.id}`,
      label: u.name,
      sub: `${u.role_name || ''} ${u.school_name ? '— ' + u.school_name : ''}`.trim(),
      href: '/dashboard/users',
      group: 'user',
    }));
    roles.forEach(r => items.push({
      key: `role-${r.id}`,
      label: r.name,
      sub: r.is_fixed ? 'Fixed role' : 'Custom role',
      badge: r.is_fixed ? 'Fixed' : 'Custom',
      badgeColor: r.is_fixed ? '#f0fdf4,#16a34a' : '#eff6ff,#2563eb',
      href: '/dashboard/roles',
      group: 'role',
    }));
    return items;
  }, [schools, users, roles]);

  /* keyboard nav */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIdx(i => Math.min(i + 1, flatItems.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIdx(i => Math.max(i - 1, -1));
      } else if (e.key === 'Enter' && selectedIdx >= 0) {
        e.preventDefault();
        navigate(flatItems[selectedIdx]);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [flatItems, selectedIdx]);

  /* scroll selected item into view */
  useEffect(() => {
    if (selectedIdx < 0 || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-idx="${selectedIdx}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [selectedIdx]);

  const navigate = (item: FlatItem | RecentItem) => {
    const recentItem: RecentItem = {
      label: item.label,
      sub: item.sub,
      href: item.href,
      group: item.group as FlatItem['group'],
    };
    saveRecent(recentItem);
    router.push(item.href);
    onClose();
  };

  const totalResults = schools.length + users.length + roles.length;
  const showEmpty = searched && !loading && totalResults === 0;
  const showRecent = !query.trim() && recent.length > 0;

  /* group icon + color */
  const groupMeta = {
    school: { Icon: Building2, color: '#4f46e5', bg: '#eef2ff', label: 'Schools' },
    user:   { Icon: Users,     color: '#0891b2', bg: '#ecfeff', label: 'Users' },
    role:   { Icon: Shield,    color: '#059669', bg: '#ecfdf5', label: 'Roles' },
  };

  /* render a result row */
  const ResultRow = ({ item, idx }: { item: FlatItem; idx: number }) => {
    const meta = groupMeta[item.group];
    const isActive = selectedIdx === idx;
    const [bgBadge, colorBadge] = (item.badgeColor ?? ',').split(',');
    return (
      <button
        key={item.key}
        data-idx={idx}
        onClick={() => navigate(item)}
        onMouseEnter={() => setSelectedIdx(idx)}
        className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${isActive ? 'bg-indigo-50 dark:bg-indigo-900/30' : 'hover:bg-gray-50 dark:hover:bg-gray-800'}`}
      >
        <div className="h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: meta.bg }}>
          <meta.Icon className="h-4 w-4" style={{ color: meta.color }} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{item.label}</p>
          {item.sub && <p className="text-xs text-gray-500 truncate">{item.sub}</p>}
        </div>
        {item.badge && bgBadge && (
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: bgBadge, color: colorBadge }}>
            {item.badge}
          </span>
        )}
        {isActive && <CornerDownLeft className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" />}
      </button>
    );
  };

  /* group section header */
  const GroupHeader = ({ group }: { group: keyof typeof groupMeta }) => {
    const meta = groupMeta[group];
    return (
      <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 dark:bg-gray-800 border-y border-gray-100 dark:border-gray-700">
        <meta.Icon className="h-3.5 w-3.5" style={{ color: meta.color }} />
        <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{meta.label}</span>
      </div>
    );
  };

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[60] flex items-start justify-center pt-[10vh] px-4"
      style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
      onMouseDown={(e) => { if (e.target === overlayRef.current) onClose(); }}
    >
      <div className="w-full max-w-2xl bg-white dark:bg-gray-900 rounded-2xl shadow-2xl overflow-hidden flex flex-col" style={{ maxHeight: '70vh' }}>

        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-800">
          {loading
            ? <Loader2 className="h-5 w-5 text-indigo-500 animate-spin flex-shrink-0" />
            : <Search className="h-5 w-5 text-gray-400 flex-shrink-0" />
          }
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelectedIdx(-1); }}
            placeholder="Search schools, users, roles..."
            className="flex-1 text-base text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none bg-transparent"
          />
          {query && (
            <button onClick={() => { setQuery(''); setSelectedIdx(-1); }} className="p-1 rounded-lg hover:bg-gray-100 transition-colors">
              <X className="h-4 w-4 text-gray-400" />
            </button>
          )}
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors ml-1">
            <span className="text-xs text-gray-400 font-medium px-1.5 py-0.5 border border-gray-200 dark:border-gray-700 rounded">Esc</span>
          </button>
        </div>

        {/* Results */}
        <div ref={listRef} className="overflow-y-auto flex-1">

          {/* Recent searches */}
          {showRecent && (
            <>
              <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700">
                <Clock className="h-3.5 w-3.5 text-gray-400" />
                <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Recent</span>
                <button
                  onClick={() => { localStorage.removeItem(RECENT_KEY); setRecent([]); }}
                  className="ml-auto text-[11px] text-gray-400 hover:text-gray-600"
                >
                  Clear
                </button>
              </div>
              {recent.map((r, i) => {
                const meta = groupMeta[r.group] ?? groupMeta.user;
                return (
                  <button
                    key={i}
                    onClick={() => { router.push(r.href); onClose(); }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 text-left transition-colors"
                  >
                    <div className="h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: meta.bg }}>
                      <meta.Icon className="h-4 w-4" style={{ color: meta.color }} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-900 truncate">{r.label}</p>
                      {r.sub && <p className="text-xs text-gray-500 truncate">{r.sub}</p>}
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-gray-300 flex-shrink-0" />
                  </button>
                );
              })}
            </>
          )}

          {/* Empty query prompt */}
          {!query.trim() && recent.length === 0 && (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <Search className="h-10 w-10 text-gray-200 mb-3" />
              <p className="text-sm text-gray-400">Start typing to search across schools, users and roles</p>
            </div>
          )}

          {/* No results */}
          {showEmpty && (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <Search className="h-10 w-10 text-gray-200 mb-3" />
              <p className="text-sm font-medium text-gray-700">No results for &ldquo;{query}&rdquo;</p>
              <p className="text-xs text-gray-400 mt-1">Try a different search term</p>
            </div>
          )}

          {/* Grouped results */}
          {!loading && totalResults > 0 && (() => {
            let idx = 0;
            return (
              <>
                {schools.length > 0 && (
                  <>
                    <GroupHeader group="school" />
                    {schools.map(s => {
                      const item = flatItems.find(f => f.key === `school-${s.id}`)!;
                      return <ResultRow key={item.key} item={item} idx={idx++} />;
                    })}
                  </>
                )}
                {users.length > 0 && (
                  <>
                    <GroupHeader group="user" />
                    {users.map(u => {
                      const item = flatItems.find(f => f.key === `user-${u.id}`)!;
                      return <ResultRow key={item.key} item={item} idx={idx++} />;
                    })}
                  </>
                )}
                {roles.length > 0 && (
                  <>
                    <GroupHeader group="role" />
                    {roles.map(r => {
                      const item = flatItems.find(f => f.key === `role-${r.id}`)!;
                      return <ResultRow key={item.key} item={item} idx={idx++} />;
                    })}
                  </>
                )}
              </>
            );
          })()}
        </div>

        {/* Footer */}
        {totalResults > 0 && (
          <div className="px-4 py-2.5 border-t border-gray-100 dark:border-gray-800 flex items-center gap-4 bg-gray-50 dark:bg-gray-800">
            <span className="text-xs text-gray-400">{totalResults} result{totalResults !== 1 ? 's' : ''}</span>
            <div className="ml-auto flex items-center gap-3 text-xs text-gray-400">
              <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 border border-gray-200 dark:border-gray-600 rounded text-[10px] bg-white dark:bg-gray-700 text-gray-500 dark:text-gray-300">↑↓</kbd> navigate</span>
              <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 border border-gray-200 dark:border-gray-600 rounded text-[10px] bg-white dark:bg-gray-700 text-gray-500 dark:text-gray-300">↵</kbd> select</span>
              <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 border border-gray-200 dark:border-gray-600 rounded text-[10px] bg-white dark:bg-gray-700 text-gray-500 dark:text-gray-300">Esc</kbd> close</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

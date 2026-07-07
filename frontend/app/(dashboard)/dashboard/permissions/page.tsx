'use client';

import { useEffect, useState, useMemo } from 'react';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { useRouter } from 'next/navigation';
import {
  Search, Shield, Loader2, AlertCircle,
  CheckCircle2, XCircle, Info, Save, RotateCcw,
  Check
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface Permission {
  id: number;
  module: string;
  action: string;
  description: string;
}

interface UserItem {
  id: number;
  name: string;
  role_name: string;
  school_name: string;
}

const MODULE_ORDER = [
  'dashboard', 'schools', 'school_settings', 'activity_logs',
  'classes', 'students', 'admissions', 'attendance', 'holidays',
  'tc', 'id_cards', 'promotions', 'users', 'roles', 'permissions'
];

const ACTIONS = ['view', 'create', 'edit', 'delete', 'print', 'issue'];

export default function PermissionsPage() {
  const router = useRouter();
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserItem | null>(null);
  const [userPermissions, setUserPermissions] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  
  // Local state for the matrix
  const [localPermIds, setLocalPermIds] = useState<Set<number>>(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const user = getUser();
    if (user?.role !== 'Super Admin' && !can('permissions', 'view')) {
      router.push('/dashboard');
      return;
    }
    setCurrentUser(user);
    fetchAll();
  }, []);

  const fetchAll = async () => {
    try {
      const [permsRes, usersRes] = await Promise.all([
        api.get('/permissions'),
        api.get('/users')
      ]);
      setPermissions(permsRes.data.permissions);
      setUsers(usersRes.data.users);
    } catch {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const fetchUserPermissions = async (userId: number) => {
    try {
      const res = await api.get(`/permissions/user/${userId}`);
      setUserPermissions(res.data);
      
      // Initialize local state with all IDs user has
      const ids = new Set<number>();
      res.data.role_permissions?.forEach((p: any) => ids.add(p.id));
      res.data.custom_permissions?.forEach((p: any) => ids.add(p.id));
      setLocalPermIds(ids);
    } catch {
      toast.error('Failed to fetch user permissions');
    }
  };

  const handleSelectUser = async (user: UserItem) => {
    setSelectedUser(user);
    await fetchUserPermissions(user.id);
  };

  const handleToggleLocal = (permId: number) => {
    if (!selectedUser) return;
    
    // Check if it's role based - if so, don't allow toggle (unless we implement deny)
    const isRoleBased = userPermissions?.role_permissions?.some((rp: any) => rp.id === permId);
    if (isRoleBased) {
      toast.error('Role permissions cannot be removed. Update the role instead.');
      return;
    }

    setLocalPermIds(prev => {
      const next = new Set(prev);
      if (next.has(permId)) next.delete(permId);
      else next.add(permId);
      return next;
    });
  };

  const handleSaveAll = async () => {
    if (!selectedUser || !userPermissions) return;
    setSaving(true);
    try {
      const initialCustomIds = userPermissions.custom_permissions?.map((p: any) => p.id) || [];
      const roleIds = userPermissions.role_permissions?.map((p: any) => p.id) || [];
      
      const toGrant = Array.from(localPermIds).filter(id => !roleIds.includes(id) && !initialCustomIds.includes(id));
      const toRevoke = initialCustomIds.filter((id: number) => !localPermIds.has(id));

      if (toGrant.length === 0 && toRevoke.length === 0) {
        toast.success('No changes to save');
        return;
      }

      // Grant new ones
      for (const pid of toGrant) {
        await api.post('/permissions/grant', {
          user_id: selectedUser.id,
          permission_id: pid,
          reason: 'Bulk update via Permission Matrix'
        });
      }

      // Revoke old ones
      for (const pid of toRevoke) {
        await api.post('/permissions/revoke', {
          user_id: selectedUser.id,
          permission_id: pid
        });
      }

      toast.success('All permissions updated successfully');
      await fetchUserPermissions(selectedUser.id);
    } catch (err: any) {
      toast.error('Failed to save some permissions');
    } finally {
      setSaving(false);
    }
  };

  const handleResetToDefault = async () => {
    if (!selectedUser || !userPermissions) return;
    if (!confirm('This will remove all custom permissions and reset to role defaults. Proceed?')) return;
    
    setSaving(true);
    try {
      const customIds = userPermissions.custom_permissions?.map((p: any) => p.id) || [];
      for (const pid of customIds) {
        await api.post('/permissions/revoke', {
          user_id: selectedUser.id,
          permission_id: pid
        });
      }
      toast.success('Permissions reset to role defaults');
      await fetchUserPermissions(selectedUser.id);
    } catch {
      toast.error('Failed to reset permissions');
    } finally {
      setSaving(false);
    }
  };

  const filteredUsers = useMemo(() => {
    let list = users;
    if (currentUser?.role === 'Branch Admin') {
      list = list.filter(u => u.role_name !== 'Super Admin' && u.id !== currentUser.id);
    }
    return list.filter(u =>
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.role_name?.toLowerCase().includes(search.toLowerCase())
    );
  }, [users, search, currentUser]);

  const matrixData = useMemo(() => {
    const grouped: Record<string, Record<string, Permission>> = {};
    permissions.forEach(p => {
      if (!grouped[p.module]) grouped[p.module] = {};
      grouped[p.module][p.action] = p;
    });

    return MODULE_ORDER.filter(m => grouped[m]).map(m => ({
      module: m,
      actions: grouped[m]
    }));
  }, [permissions]);

  const isBranchAdminSelf = currentUser?.role === 'Branch Admin' && selectedUser?.id === currentUser?.id;

  return (
    <div className="space-y-6 pb-10">
      <Toaster position="top-right" />

      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Permissions Matrix</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Standardized access control table</p>
      </div>

      <div className="grid lg:grid-cols-4 gap-6">

        {/* Left — Users list (Span 1) */}
        <div className="lg:col-span-1 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 flex flex-col h-[calc(100vh-12rem)]">
          <div className="p-4 border-b border-gray-100 dark:border-gray-800">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Select User</h2>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search users..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-gray-50 dark:divide-gray-800/50">
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
              </div>
            ) : filteredUsers.map(user => (
              <button
                key={user.id}
                onClick={() => handleSelectUser(user)}
                className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors text-left ${
                  selectedUser?.id === user.id ? 'bg-indigo-50 dark:bg-indigo-900/20' : ''
                }`}
              >
                <div className="h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 bg-indigo-500">
                  {user.name?.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{user.name}</p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 uppercase font-bold tracking-tight">{user.role_name}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right — Matrix View (Span 3) */}
        <div className="lg:col-span-3 space-y-4">
          {!selectedUser ? (
            <div className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-100 dark:border-gray-700 h-full flex flex-col items-center justify-center py-32 text-center shadow-sm">
              <Shield className="h-10 w-10 text-gray-200 mb-3" />
              <p className="text-gray-500 dark:text-gray-400 font-medium">Select a user to view matrix</p>
            </div>
          ) : (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
              
              {/* Header Card */}
              <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-xl flex items-center justify-center text-white font-bold bg-indigo-600 shadow-md">
                    {selectedUser.name?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900 dark:text-white">{selectedUser.name}</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 uppercase font-bold tracking-widest mt-0.5">
                      {selectedUser.role_name} • {selectedUser.school_name || 'Global Access'}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleResetToDefault}
                    disabled={saving || isBranchAdminSelf}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-all disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset to Role
                  </button>
                  <button
                    onClick={handleSaveAll}
                    disabled={saving || isBranchAdminSelf}
                    className="flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-200 dark:shadow-none transition-all disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    Save All Changes
                  </button>
                </div>
              </div>

              {isBranchAdminSelf && (
                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800 p-3 rounded-xl flex items-center gap-2 text-amber-700 dark:text-amber-400 text-xs">
                  <Info className="h-4 w-4 shrink-0" />
                  You cannot edit your own permissions. Contact Super Admin.
                </div>
              )}

              {/* Matrix Table */}
              <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-gray-100 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
                        <th className="px-6 py-4 text-left text-xs font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">Module / Page</th>
                        <th className="px-4 py-4 text-center text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">VIEW</th>
                        <th className="px-4 py-4 text-center text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">CREATE</th>
                        <th className="px-4 py-4 text-center text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">EDIT</th>
                        <th className="px-4 py-4 text-center text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">DELETE</th>
                        <th className="px-4 py-4 text-center text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-800/50">
                      {matrixData.map((row, idx) => (
                        <tr key={row.module} className={`${idx % 2 === 0 ? 'bg-white dark:bg-gray-900' : 'bg-gray-50/30 dark:bg-gray-800/10'} hover:bg-indigo-50/20 dark:hover:bg-indigo-900/10 transition-colors`}>
                          <td className="px-6 py-4">
                            <span className="text-sm font-bold text-gray-700 dark:text-gray-300 capitalize">
                              {row.module.replace(/_/g, ' ')}
                            </span>
                          </td>
                          {['view', 'create', 'edit', 'delete'].map(action => {
                            const p = row.actions[action];
                            if (!p) return <td key={action} className="px-4 py-4" />;
                            
                            const isRoleBased = userPermissions?.role_permissions?.some((rp: any) => rp.id === p.id);
                            const isChecked = localPermIds.has(p.id);

                            return (
                              <td key={action} className="px-4 py-4 text-center">
                                <label className={`relative inline-flex items-center justify-center cursor-pointer group ${isRoleBased ? 'cursor-not-allowed opacity-60' : ''}`}>
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => handleToggleLocal(p.id)}
                                    disabled={isRoleBased || isBranchAdminSelf}
                                    className="sr-only peer"
                                  />
                                  <div className={`h-5 w-5 rounded-md border-2 transition-all flex items-center justify-center ${
                                    isChecked 
                                      ? 'bg-green-500 border-green-500 shadow-sm' 
                                      : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 group-hover:border-indigo-400'
                                  }`}>
                                    {isChecked && <Check className="h-3 w-3 text-white stroke-[4px]" />}
                                  </div>
                                  {isRoleBased && <span className="absolute -bottom-3 text-[7px] font-black text-indigo-500 uppercase tracking-tighter">Role</span>}
                                </label>
                              </td>
                            );
                          })}
                          <td className="px-4 py-4">
                             <div className="flex flex-col gap-1 items-center">
                               {Object.entries(row.actions).filter(([a]) => !['view', 'create', 'edit', 'delete'].includes(a)).map(([action, p]) => {
                                  const isRoleBased = userPermissions?.role_permissions?.some((rp: any) => rp.id === p.id);
                                  const isChecked = localPermIds.has(p.id);
                                  return (
                                    <div key={action} className="flex items-center gap-1.5">
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() => handleToggleLocal(p.id)}
                                        disabled={isRoleBased || isBranchAdminSelf}
                                        className="h-3 w-3 rounded text-indigo-600 focus:ring-indigo-500"
                                      />
                                      <span className="text-[10px] font-bold text-gray-400 uppercase">{action}</span>
                                    </div>
                                  );
                               })}
                             </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-6 px-4 py-3 bg-gray-50/50 dark:bg-gray-800/50 rounded-xl border border-gray-100 dark:border-gray-700">
                <div className="flex items-center gap-2">
                   <div className="h-4 w-4 rounded bg-green-500 flex items-center justify-center"><Check className="h-2.5 w-2.5 text-white" /></div>
                   <span className="text-[10px] font-bold text-gray-500 uppercase tracking-tight">Permission Granted</span>
                </div>
                <div className="flex items-center gap-2">
                   <div className="h-4 w-4 rounded border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"></div>
                   <span className="text-[10px] font-bold text-gray-500 uppercase tracking-tight">No Access</span>
                </div>
                <div className="flex items-center gap-2">
                   <span className="text-[9px] font-black text-indigo-500 uppercase tracking-tighter">Role</span>
                   <span className="text-[10px] font-bold text-gray-500 uppercase tracking-tight">Inherited from role (Fixed)</span>
                </div>
              </div>

            </div>
          )}
        </div>
      </div>
    </div>
  );
}

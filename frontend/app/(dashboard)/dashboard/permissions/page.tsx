'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import {
  Search, Key, Shield, User, Clock,
  Plus, X, Loader2, AlertCircle, Trash2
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

export default function PermissionsPage() {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showGrantModal, setShowGrantModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserItem | null>(null);
  const [userPermissions, setUserPermissions] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [form, setForm] = useState({
    user_id: '',
    permission_id: '',
    valid_till: '',
    reason: ''
  });

  useEffect(() => {
    setCurrentUser(getUser());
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
    } catch {
      toast.error('Failed to fetch user permissions');
    }
  };

  const handleSelectUser = async (user: UserItem) => {
    setSelectedUser(user);
    await fetchUserPermissions(user.id);
  };

  const handleGrant = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/permissions/grant', {
        user_id: parseInt(form.user_id),
        permission_id: parseInt(form.permission_id),
        valid_till: form.valid_till || null,
        reason: form.reason
      });
      toast.success('Permission granted successfully!');
      setShowGrantModal(false);
      setForm({ user_id: '', permission_id: '', valid_till: '', reason: '' });
      if (selectedUser) fetchUserPermissions(selectedUser.id);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to grant permission');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (userId: number, permissionId: number) => {
    if (!confirm('Revoke this permission?')) return;
    try {
      await api.post('/permissions/revoke', {
        user_id: userId,
        permission_id: permissionId
      });
      toast.success('Permission revoked!');
      if (selectedUser) fetchUserPermissions(selectedUser.id);
    } catch {
      toast.error('Failed to revoke permission');
    }
  };

  const handleCleanup = async () => {
    try {
      const res = await api.post('/permissions/cleanup');
      toast.success(res.data.message);
    } catch {
      toast.error('Failed to cleanup permissions');
    }
  };

  const groupedPermissions = permissions.reduce((acc, perm) => {
    if (!acc[perm.module]) acc[perm.module] = [];
    acc[perm.module].push(perm);
    return acc;
  }, {} as Record<string, Permission[]>);

  const filteredUsers = users.filter(u =>
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.role_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Permissions</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Manage user permissions</p>
        </div>
        <div className="flex gap-2">
          {currentUser?.role === 'Super Admin' && (
            <button
              onClick={handleCleanup}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-amber-600 bg-amber-50 hover:bg-amber-100 transition-colors"
            >
              <Clock className="h-4 w-4" />
              Cleanup Expired
            </button>
          )}
          <button
            onClick={() => setShowGrantModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
          >
            <Plus className="h-4 w-4" />
            Grant Permission
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">

        {/* Left — Users list */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden">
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

          <div className="divide-y divide-gray-50 max-h-96 overflow-y-auto">
            {loading && (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
              </div>
            )}
            {!loading && filteredUsers.map(user => (
              <button
                key={user.id}
                onClick={() => handleSelectUser(user)}
                className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-left ${
                  selectedUser?.id === user.id ? 'bg-indigo-50' : ''
                }`}
              >
                <div
                  className="h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  {user.name?.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{user.name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{user.role_name}</p>
                </div>
                {selectedUser?.id === user.id && (
                  <div className="ml-auto w-2 h-2 rounded-full bg-indigo-500 flex-shrink-0" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Right — User permissions */}
        <div className="lg:col-span-2 space-y-4">
          {!selectedUser ? (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 flex flex-col items-center justify-center py-20 text-center">
              <AlertCircle className="h-10 w-10 text-gray-300 mb-3" />
              <p className="text-gray-500 dark:text-gray-400 text-sm">Select a user to view permissions</p>
            </div>
          ) : (
            <>
              {/* User info */}
              <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5">
                <div className="flex items-center gap-3">
                  <div
                    className="h-12 w-12 rounded-full flex items-center justify-center text-white font-bold"
                    style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                  >
                    {selectedUser.name?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-white">{selectedUser.name}</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{selectedUser.role_name} — {selectedUser.school_name || 'All Schools'}</p>
                  </div>
                </div>
              </div>

              {/* Role permissions */}
              {userPermissions && (
                <>
                  <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5">
                    <div className="flex items-center gap-2 mb-4">
                      <Shield className="h-4 w-4 text-indigo-500" />
                      <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                        Role Permissions ({userPermissions.role_permissions?.length || 0})
                      </h3>
                    </div>
                    {userPermissions.role_permissions?.length === 0 ? (
                      <p className="text-sm text-gray-400">No role permissions assigned</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {userPermissions.role_permissions?.map((perm: Permission) => (
                          <span
                            key={perm.id}
                            className="text-xs px-2.5 py-1 rounded-full font-medium"
                            style={{ background: '#eef2ff', color: '#4f46e5' }}
                          >
                            {perm.module}.{perm.action}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Custom permissions */}
                  <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <Key className="h-4 w-4 text-green-500" />
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                          Custom Permissions ({userPermissions.custom_permissions?.length || 0})
                        </h3>
                      </div>
                      <button
                        onClick={() => {
                          setForm({ ...form, user_id: selectedUser.id.toString() });
                          setShowGrantModal(true);
                        }}
                        className="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
                      >
                        + Add
                      </button>
                    </div>

                    {userPermissions.custom_permissions?.length === 0 ? (
                      <p className="text-sm text-gray-400">No custom permissions</p>
                    ) : (
                      <div className="space-y-2">
                        {userPermissions.custom_permissions?.map((perm: any) => (
                          <div
                            key={perm.id}
                            className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-gray-800"
                          >
                            <div>
                              <span
                                className="text-xs px-2.5 py-1 rounded-full font-medium"
                                style={{ background: '#ecfdf5', color: '#059669' }}
                              >
                                {perm.module}.{perm.action}
                              </span>
                              <div className="flex items-center gap-3 mt-1.5">
                                {perm.reason && (
                                  <p className="text-xs text-gray-500 dark:text-gray-400">
                                    Reason: {perm.reason}
                                  </p>
                                )}
                                {perm.valid_till && (
                                  <p className="text-xs text-amber-500 flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    Expires: {new Date(perm.valid_till).toLocaleDateString('en-IN')}
                                  </p>
                                )}
                                {perm.granted_by_name && (
                                  <p className="text-xs text-gray-400 flex items-center gap-1">
                                    <User className="h-3 w-3" />
                                    By: {perm.granted_by_name}
                                  </p>
                                )}
                              </div>
                            </div>
                            <button
                              onClick={() => handleRevoke(selectedUser.id, perm.id)}
                              className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 transition-colors"
                              title="Revoke permission"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Grant Permission Modal */}
      {showGrantModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-md shadow-xl">
            <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">Grant Permission</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Assign custom permission to a user</p>
              </div>
              <button onClick={() => setShowGrantModal(false)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>

            <form onSubmit={handleGrant} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">User *</label>
                <select
                  value={form.user_id}
                  onChange={(e) => setForm({ ...form, user_id: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                >
                  <option value="">Select user</option>
                  {users.map(u => (
                    <option key={u.id} value={u.id}>{u.name} — {u.role_name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Permission *</label>
                <select
                  value={form.permission_id}
                  onChange={(e) => setForm({ ...form, permission_id: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                >
                  <option value="">Select permission</option>
                  {Object.entries(groupedPermissions).map(([module, perms]) => (
                    <optgroup key={module} label={module.toUpperCase()}>
                      {perms.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.action} — {p.description}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Valid Till (optional)
                </label>
                <input
                  type="date"
                  value={form.valid_till}
                  onChange={(e) => setForm({ ...form, valid_till: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  min={new Date().toISOString().split('T')[0]}
                />
                <p className="text-xs text-gray-400 mt-1">Leave empty for permanent permission</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Reason (optional)
                </label>
                <input
                  type="text"
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. Temporary access while accountant is on leave"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowGrantModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  {submitting ? 'Granting...' : 'Grant Permission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
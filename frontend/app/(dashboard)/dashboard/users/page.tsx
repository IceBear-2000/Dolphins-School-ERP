'use client';

import { useEffect, useState, useRef } from 'react';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import { can, fetchAndCachePermissions } from '@/lib/permissions';
import { useRouter } from 'next/navigation';
import {
  Plus, Search, UserCheck, UserX, Trash2,
  CheckCircle, XCircle, Loader2, AlertCircle,
  Shield, Building2, Phone, Mail, Clock, Pencil, Crown, Copy, LockKeyhole, LockOpen
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface User {
  id: number;
  name: string;
  email: string;
  mobile: string;
  role_id: number;
  role_name: string;
  school_name: string;
  school_id: number;
  status: string;
  delete_requested: boolean;
  last_login: string;
  created_at: string;
  photo?: string;
  locked_until?: string | null;
  failed_attempts?: number;
}

interface Role {
  id: number;
  name: string;
  is_fixed: boolean;
}

interface School {
  id: number;
  name: string;
  is_active: boolean;
}

interface Credentials {
  loginId: string;
  tempPassword: string;
}

export default function UsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterRole, setFilterRole] = useState('all');
  const [filterSchool, setFilterSchool] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteRequests, setShowDeleteRequests] = useState(false);
  const [showCredentials, setShowCredentials] = useState(false);
  const [deleteRequests, setDeleteRequests] = useState<User[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [credentials, setCredentials] = useState<Credentials | null>(null);

  const photoRef = useRef<HTMLInputElement>(null);
  const editPhotoRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    name: '', email: '', mobile: '', role_id: '', school_id: '', photo: ''
  });
  const [photoPreview, setPhotoPreview] = useState('');

  const [editForm, setEditForm] = useState({
    name: '', email: '', mobile: '', role_id: '', school_id: ''
  });
  const [editPhotoPreview, setEditPhotoPreview] = useState('');

  useEffect(() => {
    const checkAccess = async () => {
      const user = getUser();
      if (!user) return;
      if (user.role !== 'Super Admin' && user.role !== 'Branch Admin') {
        router.push('/dashboard');
        return;
      }
      // For Branch Admin, check if they have users view permission
      if (user.role === 'Branch Admin') {
        await fetchAndCachePermissions();
        if (!can('users', 'view')) {
          router.push('/dashboard');
          return;
        }
      }
      setCurrentUser(user);
      fetchAll();
    };
    checkAccess();
  }, []);

  const fetchAll = async () => {
    try {
      const [usersRes, rolesRes] = await Promise.all([
        api.get('/users'),
        api.get('/roles'),
      ]);
      setUsers(usersRes.data.users);
      setRoles(rolesRes.data.roles);

      const u = getUser();
      if (u?.role === 'Super Admin') {
        const schoolsRes = await api.get('/schools');
        setSchools(schoolsRes.data.schools);
      }
    } catch {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const fetchDeleteRequests = async () => {
    try {
      const res = await api.get('/users/delete-requests');
      setDeleteRequests(res.data.requests);
      setShowDeleteRequests(true);
    } catch {
      toast.error('Failed to fetch delete requests');
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setPhotoPreview(base64);
      setForm(f => ({ ...f, photo: base64 }));
    };
    reader.readAsDataURL(file);
  };

  const handleEditPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setEditPhotoPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleCreateUser = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/users', {
        name: form.name,
        email: form.email || null,
        mobile: form.mobile,
        role_id: form.role_id ? parseInt(form.role_id) : undefined,
        school_id: form.school_id ? parseInt(form.school_id) : null,
        photo: form.photo || null,
      });
      setShowModal(false);
      setForm({ name: '', email: '', mobile: '', role_id: '', school_id: '', photo: '' });
      setPhotoPreview('');
      if (res.data.user?.id) {
        localStorage.setItem(`force_password_change_${res.data.user.id}`, 'true');
      }
      setCredentials({
        loginId: form.mobile || form.email,
        tempPassword: res.data.temp_password
      });
      setShowCredentials(true);
      fetchAll();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditOpen = (user: User) => {
    setEditingUser(user);
    setEditForm({
      name: user.name || '',
      email: user.email || '',
      mobile: user.mobile || '',
      role_id: user.role_id?.toString() || '',
      school_id: user.school_id?.toString() || ''
    });
    setEditPhotoPreview(user.photo || '');
    setShowEditModal(true);
  };

  const handleUpdateUser = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSubmitting(true);
    try {
      const updateData: any = {
        name: editForm.name,
        email: editForm.email || null,
        mobile: editForm.mobile,
        role_id: editForm.role_id ? parseInt(editForm.role_id) : undefined,
        school_id: editForm.school_id ? parseInt(editForm.school_id) : undefined,
      };
      if (editPhotoPreview !== (editingUser.photo || '')) {
        updateData.photo = editPhotoPreview || null;
      }
      await api.put(`/users/${editingUser.id}`, updateData);
      toast.success('User updated successfully!');
      setShowEditModal(false);
      setEditingUser(null);
      setEditPhotoPreview('');
      fetchAll();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update user');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSuspend = async (id: number) => {
    try {
      await api.patch(`/users/${id}/suspend`);
      toast.success('User suspended!');
      fetchAll();
    } catch {
      toast.error('Failed to suspend user');
    }
  };

  const handleActivate = async (id: number) => {
    try {
      await api.patch(`/users/${id}/activate`);
      toast.success('User activated!');
      fetchAll();
    } catch {
      toast.error('Failed to activate user');
    }
  };

  const handleDeleteRequest = async (id: number) => {
    if (!confirm('Send delete request for this user?')) return;
    try {
      await api.patch(`/users/${id}/delete-request`);
      toast.success('Delete request sent!');
      fetchAll();
    } catch {
      toast.error('Failed to send delete request');
    }
  };

  const handleApproveDelete = async (id: number) => {
    if (!confirm('Permanently delete this user? This cannot be undone.')) return;
    try {
      await api.patch(`/users/${id}/approve-delete`);
      toast.success('User deleted!');
      fetchDeleteRequests();
      fetchAll();
    } catch {
      toast.error('Failed to delete user');
    }
  };

  const handleUnlock = async (id: number) => {
    try {
      await api.patch(`/auth/unlock/${id}`);
      toast.success('User account unlocked!');
      fetchAll();
    } catch {
      toast.error('Failed to unlock user');
    }
  };

  const handleRejectDelete = async (id: number) => {
    try {
      await api.patch(`/users/${id}/reject-delete`);
      toast.success('Delete request rejected — user reactivated!');
      fetchDeleteRequests();
      fetchAll();
    } catch {
      toast.error('Failed to reject delete request');
    }
  };

  const handleCopyCredentials = () => {
    if (!credentials) return;
    const text = `Login Credentials\nLogin Email/Mobile: ${credentials.loginId}\nTemporary Password: ${credentials.tempPassword}\nLogin URL: http://localhost:3000/login`;
    navigator.clipboard.writeText(text);
    toast.success('Credentials copied!');
  };

  const sortedUsers = [...users].sort((a, b) => {
    if (a.role_name === 'Super Admin') return -1;
    if (b.role_name === 'Super Admin') return 1;
    return 0;
  });

  const filteredRoles = currentUser?.role === 'Branch Admin' 
    ? roles.filter(r => r.name !== 'Super Admin' && r.name !== 'Branch Admin')
    : roles;

  const filtered = sortedUsers.filter(u => {
    const matchSearch =
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase()) ||
      u.mobile?.includes(search);
    const matchStatus = filterStatus === 'all' || u.status === filterStatus;
    const matchRole = filterRole === 'all' || u.role_name === filterRole;
    const matchSchool = filterSchool === 'all' || u.school_id?.toString() === filterSchool;
    return matchSearch && matchStatus && matchRole && matchSchool;
  });

  const statusColor = (status: string) => {
    switch (status) {
      case 'active': return { bg: '#ecfdf5', color: '#059669' };
      case 'suspended': return { bg: '#fef3c7', color: '#d97706' };
      case 'deleted': return { bg: '#fef2f2', color: '#dc2626' };
      default: return { bg: '#f3f4f6', color: '#6b7280' };
    }
  };

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Users</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Manage all ERP users</p>
        </div>
        <div className="flex gap-2">
          {currentUser?.role === 'Super Admin' && (
            <button
              onClick={fetchDeleteRequests}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
              Delete Requests
            </button>
          )}
          {(currentUser?.role === 'Super Admin' || can('users', 'create')) && (
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90"
              style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
            >
              <Plus className="h-4 w-4" />
              Add User
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-800"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <select
          value={filterRole}
          onChange={(e) => setFilterRole(e.target.value)}
          className="px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-800"
        >
          <option value="all">All Roles</option>
          {roles.map(r => (
            <option key={r.id} value={r.name}>{r.name}</option>
          ))}
        </select>
        {schools.length > 0 && (
          <select
            value={filterSchool}
            onChange={(e) => setFilterSchool(e.target.value)}
            className="px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-800"
          >
            <option value="all">All Schools</option>
            {schools.map(s => (
              <option key={s.id} value={s.id.toString()}>{s.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        </div>
      )}

      {/* Empty */}
      {!loading && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <AlertCircle className="h-10 w-10 text-gray-300 mb-3" />
          <p className="text-gray-500 dark:text-gray-400 text-sm">No users found</p>
        </div>
      )}

      {/* Users Table */}
      {!loading && filtered.length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800">
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">User</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Contact</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Role</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">School</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Last Login</th>
                  <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {filtered.map((user) => {
                  const sc = statusColor(user.status);
                  const isSuperAdmin = user.role_name === 'Super Admin';
                  return (
                    <tr
                      key={user.id}
                      className={`hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${isSuperAdmin ? 'bg-amber-50/40 dark:bg-amber-900/5' : ''}`}
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="h-9 w-9 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0 overflow-hidden"
                            style={{ background: isSuperAdmin ? 'linear-gradient(135deg, #f59e0b, #d97706)' : 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                          >
                            {user.photo ? (
                              <img src={user.photo} alt={user.name} className="h-full w-full object-cover" />
                            ) : (
                              user.name?.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-semibold text-gray-900 dark:text-white">{user.name}</p>
                              {isSuperAdmin && <Crown className="h-3.5 w-3.5 text-amber-500" />}
                            </div>
                            {user.locked_until && new Date(user.locked_until) > new Date() && (
                              <span className="flex items-center gap-1 text-xs text-red-500 font-medium">
                                <LockKeyhole className="h-3 w-3" />Locked
                              </span>
                            )}
                            {user.delete_requested && (
                              <span className="text-xs text-red-500 font-medium">Delete Pending</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="space-y-1">
                          {user.email && (
                            <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                              <Mail className="h-3 w-3" />
                              {user.email}
                            </div>
                          )}
                          <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                            <Phone className="h-3 w-3" />
                            {user.mobile}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <Shield className="h-3.5 w-3.5 text-indigo-400" />
                          <span className="text-sm text-gray-700 dark:text-gray-300">{user.role_name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-gray-400" />
                          <span className="text-sm text-gray-600 dark:text-gray-400">{user.school_name || 'All Schools'}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className="text-xs font-medium px-2.5 py-1 rounded-full"
                          style={{ background: sc.bg, color: sc.color }}
                        >
                          {user.status}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                          <Clock className="h-3 w-3" />
                          {user.last_login
                            ? new Date(user.last_login).toLocaleDateString('en-IN')
                            : 'Never'
                          }
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {!isSuperAdmin && (
                            <>
                              {(isSuperAdmin || can('users', 'edit')) && (
                                <button
                                  onClick={() => handleEditOpen(user)}
                                  className="p-1.5 rounded-lg text-indigo-500 hover:bg-indigo-50 transition-colors"
                                  title="Edit user"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                              )}
                              {(isSuperAdmin || can('users', 'delete')) && (
                                <>
                                  {user.status === 'active' && (
                                    <button
                                      onClick={() => handleSuspend(user.id)}
                                      className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-50 transition-colors"
                                      title="Suspend user"
                                    >
                                      <UserX className="h-4 w-4" />
                                    </button>
                                  )}
                                  {user.status === 'suspended' && (
                                    <button
                                      onClick={() => handleActivate(user.id)}
                                      className="p-1.5 rounded-lg text-green-500 hover:bg-green-50 transition-colors"
                                      title="Activate user"
                                    >
                                      <UserCheck className="h-4 w-4" />
                                    </button>
                                  )}
                                  {!user.delete_requested && (
                                    <button
                                      onClick={() => handleDeleteRequest(user.id)}
                                      className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 transition-colors"
                                      title="Request delete"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  )}
                                </>
                              )}
                              {user.locked_until && new Date(user.locked_until) > new Date() && (
                                <button
                                  onClick={() => handleUnlock(user.id)}
                                  className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                                  title="Unlock account"
                                >
                                  <LockOpen className="h-4 w-4" />
                                </button>
                              )}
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
        </div>
      )}

      {/* Add User Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-md shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">Add New User</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">User will receive login credentials</p>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 space-y-4">
              {/* Photo Upload */}
              <div className="flex flex-col items-center gap-2">
                <div
                  onClick={() => photoRef.current?.click()}
                  className="h-20 w-20 rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center cursor-pointer overflow-hidden hover:border-indigo-400 transition-colors"
                  style={photoPreview ? { borderStyle: 'solid' } : {}}
                >
                  {photoPreview ? (
                    <img src={photoPreview} alt="preview" className="h-full w-full object-cover" />
                  ) : (
                    <div className="text-center">
                      <div className="text-2xl text-gray-300">+</div>
                      <p className="text-xs text-gray-400">Photo</p>
                    </div>
                  )}
                </div>
                <input ref={photoRef} type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
                <p className="text-xs text-gray-400">Optional profile photo</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Rahul Sharma"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Mobile <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="9876543210"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="rahul@email.com"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Role</label>
                <select
                  value={form.role_id}
                  onChange={(e) => setForm({ ...form, role_id: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select role</option>
                  {filteredRoles.map(r => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>

              {currentUser?.role === 'Super Admin' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">School</label>
                  <select
                    value={form.school_id}
                    onChange={(e) => setForm({ ...form, school_id: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">All Schools (Super Admin)</option>
                    {schools.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); setPhotoPreview(''); setForm({ name: '', email: '', mobile: '', role_id: '', school_id: '', photo: '' }); }}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  {submitting ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {showEditModal && editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-md shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">Edit User</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Update details for {editingUser.name}</p>
            </div>

            <form onSubmit={handleUpdateUser} className="p-6 space-y-4">
              {/* Photo Upload */}
              <div className="flex flex-col items-center gap-2">
                <div
                  onClick={() => editPhotoRef.current?.click()}
                  className="h-20 w-20 rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center cursor-pointer overflow-hidden hover:border-indigo-400 transition-colors"
                  style={editPhotoPreview ? { borderStyle: 'solid' } : {}}
                >
                  {editPhotoPreview ? (
                    <img src={editPhotoPreview} alt="preview" className="h-full w-full object-cover" />
                  ) : (
                    <div className="text-center">
                      <div className="text-2xl text-gray-300">+</div>
                      <p className="text-xs text-gray-400">Photo</p>
                    </div>
                  )}
                </div>
                <input ref={editPhotoRef} type="file" accept="image/*" onChange={handleEditPhotoChange} className="hidden" />
                <p className="text-xs text-gray-400">Click to change photo</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Mobile <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={editForm.mobile}
                    onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Role</label>
                <select
                  value={editForm.role_id}
                  onChange={(e) => setEditForm({ ...editForm, role_id: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select role</option>
                  {filteredRoles.map(r => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>

              {currentUser?.role === 'Super Admin' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">School</label>
                  <select
                    value={editForm.school_id}
                    onChange={(e) => setEditForm({ ...editForm, school_id: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">All Schools (Super Admin)</option>
                    {schools.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowEditModal(false); setEditingUser(null); setEditPhotoPreview(''); }}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Credentials Popup */}
      {showCredentials && credentials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-sm shadow-xl">
            <div className="p-6 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-3 mb-1">
                <div className="h-10 w-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                </div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">User Created!</h2>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Share these credentials with the user:</p>
            </div>
            <div className="p-6 space-y-3">
              <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-gray-500 dark:text-gray-400 shrink-0">Login Email/Mobile:</span>
                  <span className="font-semibold text-gray-900 dark:text-white text-right break-all">{credentials.loginId}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-gray-500 dark:text-gray-400 shrink-0">Temporary Password:</span>
                  <span className="font-mono font-bold text-indigo-600">{credentials.tempPassword}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-gray-500 dark:text-gray-400 shrink-0">Login URL:</span>
                  <span className="text-indigo-500 text-xs">http://localhost:3000/login</span>
                </div>
              </div>
              <p className="text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
                User must change password after first login.
              </p>
              <div className="flex gap-3 pt-1">
                <button
                  onClick={handleCopyCredentials}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-indigo-600 border border-indigo-200 hover:bg-indigo-50 transition-colors"
                >
                  <Copy className="h-4 w-4" />
                  Copy Credentials
                </button>
                <button
                  onClick={() => setShowCredentials(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Requests Modal */}
      {showDeleteRequests && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-2xl max-h-[80vh] overflow-y-auto shadow-xl">
            <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">Delete Requests</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{deleteRequests.length} pending request(s)</p>
              </div>
              <button
                onClick={() => setShowDeleteRequests(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-3">
              {deleteRequests.length === 0 && (
                <p className="text-center text-gray-400 text-sm py-8">No pending delete requests</p>
              )}
              {deleteRequests.map((req: any) => (
                <div key={req.id} className="flex items-center justify-between p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800">
                  <div>
                    <p className="font-semibold text-sm text-gray-900 dark:text-white">{req.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{req.role_name} — {req.school_name || 'All Schools'}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Requested by: {req.requested_by_name} on {new Date(req.delete_requested_at).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleRejectDelete(req.id)}
                      className="p-2 rounded-lg text-green-500 hover:bg-green-50 transition-colors"
                      title="Reject — reactivate user"
                    >
                      <CheckCircle className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => handleApproveDelete(req.id)}
                      className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                      title="Approve — permanently delete"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

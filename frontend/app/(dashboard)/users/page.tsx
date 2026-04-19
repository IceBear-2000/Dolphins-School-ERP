'use client';

import { useEffect, useRef, useState } from 'react';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import {
  Plus, Search, UserCheck, UserX, Trash2,
  CheckCircle, XCircle, Loader2, AlertCircle,
  Shield, Building2, Phone, Mail, Clock,
  Pencil, Crown, Copy, Check, Camera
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
}

interface Role { id: number; name: string; is_fixed: boolean; }
interface School { id: number; name: string; is_active: boolean; }

interface Credentials {
  loginId: string;
  password: string;
}

interface CurrentUser {
  id: number;
  name: string;
  role: string;
  school_id?: number;
}

const emptyForm = { name: '', email: '', mobile: '', role_id: '', school_id: '', photo: '' };

const inputClass = 'w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500';
const selectClass = `${inputClass} appearance-none`;


export default function UsersPage() {
  const [users, setUsers]     = useState<User[]>([]);
  const [roles, setRoles]     = useState<Role[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterRole,   setFilterRole]   = useState('all');
  const [filterSchool, setFilterSchool] = useState('all');

  const [showModal, setShowModal]             = useState(false);
  const [editingId, setEditingId]             = useState<number | null>(null);
  const [showDeleteRequests, setShowDeleteRequests] = useState(false);
  const [deleteRequests, setDeleteRequests]   = useState<User[]>([]);
  const [submitting, setSubmitting]           = useState(false);
  const [currentUser]                         = useState<CurrentUser | null>(() => getUser() as CurrentUser | null);
  const [form, setForm]                       = useState(emptyForm);
  const [photoPreview, setPhotoPreview]       = useState('');
  const [credentials, setCredentials]         = useState<Credentials | null>(null);
  const [copied, setCopied]                   = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const fetchAll = async () => {
    try {
      const [usersRes, rolesRes] = await Promise.all([api.get('/users'), api.get('/roles')]);
      setUsers(usersRes.data.users);
      setRoles(rolesRes.data.roles);
      if (currentUser?.role === 'Super Admin') {
        const schoolsRes = await api.get('/schools');
        setSchools(schoolsRes.data.schools);
      }
    } catch {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchAll();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchDeleteRequests = async () => {
    try {
      const res = await api.get('/users/delete-requests');
      setDeleteRequests(res.data.requests);
      setShowDeleteRequests(true);
    } catch {
      toast.error('Failed to fetch delete requests');
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setPhotoPreview('');
    setShowModal(true);
  };

  const openEdit = (user: User) => {
    setEditingId(user.id);
    setForm({
      name: user.name || '',
      email: user.email || '',
      mobile: user.mobile || '',
      role_id: String(user.role_id || ''),
      school_id: String(user.school_id || ''),
      photo: '',
    });
    setPhotoPreview('');
    setShowModal(true);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = ev.target?.result as string;
      setPhotoPreview(base64);
      setForm(f => ({ ...f, photo: base64 }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        role_id: form.role_id ? parseInt(form.role_id) : undefined,
        school_id: form.school_id ? parseInt(form.school_id) : null,
      };
      if (editingId !== null) {
        await api.put(`/users/${editingId}`, payload);
        toast.success('User updated successfully!');
        setShowModal(false);
        fetchAll();
      } else {
        const res = await api.post('/users', payload);
        setShowModal(false);
        setCredentials({
          loginId: form.email || form.mobile,
          password: res.data.temp_password,
        });
        fetchAll();
      }
      setForm(emptyForm);
      setPhotoPreview('');
    } catch (err: any) {
      toast.error(err.response?.data?.message || (editingId ? 'Failed to update user' : 'Failed to create user'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSuspend = async (id: number) => {
    try { await api.patch(`/users/${id}/suspend`); toast.success('User suspended!'); fetchAll(); }
    catch { toast.error('Failed to suspend user'); }
  };

  const handleActivate = async (id: number) => {
    try { await api.patch(`/users/${id}/activate`); toast.success('User activated!'); fetchAll(); }
    catch { toast.error('Failed to activate user'); }
  };

  const handleDeleteRequest = async (id: number) => {
    if (!confirm('Send delete request for this user?')) return;
    try { await api.patch(`/users/${id}/delete-request`); toast.success('Delete request sent!'); fetchAll(); }
    catch { toast.error('Failed to send delete request'); }
  };

  const handleApproveDelete = async (id: number) => {
    if (!confirm('Permanently delete this user? This cannot be undone.')) return;
    try { await api.patch(`/users/${id}/approve-delete`); toast.success('User deleted!'); fetchDeleteRequests(); fetchAll(); }
    catch { toast.error('Failed to delete user'); }
  };

  const handleRejectDelete = async (id: number) => {
    try { await api.patch(`/users/${id}/reject-delete`); toast.success('Delete request rejected — user reactivated!'); fetchDeleteRequests(); fetchAll(); }
    catch { toast.error('Failed to reject delete request'); }
  };

  const copyCredentials = () => {
    if (!credentials) return;
    const text = `School ERP Login Credentials\n\nLogin ID: ${credentials.loginId}\nTemporary Password: ${credentials.password}\nLogin URL: ${window.location.origin}/login\n\nPlease change your password after first login.`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // Sort: Super Admin first, then rest
  const sorted = [...users].sort((a, b) => {
    if (a.role_name === 'Super Admin') return -1;
    if (b.role_name === 'Super Admin') return 1;
    return 0;
  });

  const filtered = sorted.filter(u => {
    const matchSearch =
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase()) ||
      u.mobile?.includes(search);
    const matchStatus = filterStatus === 'all' || u.status === filterStatus;
    const matchRole   = filterRole   === 'all' || String(u.role_name) === filterRole;
    const matchSchool = filterSchool === 'all' || String(u.school_id) === filterSchool;
    return matchSearch && matchStatus && matchRole && matchSchool;
  });

  const statusColor = (status: string) => {
    switch (status) {
      case 'active':    return { bg: '#ecfdf5', color: '#059669' };
      case 'suspended': return { bg: '#fef3c7', color: '#d97706' };
      case 'deleted':   return { bg: '#fef2f2', color: '#dc2626' };
      default:          return { bg: '#f3f4f6', color: '#6b7280' };
    }
  };

  const isSuperAdmin = (u: User) => u.role_name === 'Super Admin';

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Users</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage all ERP users</p>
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
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
          >
            <Plus className="h-4 w-4" />
            Add User
          </button>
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
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
          />
        </div>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
          className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white appearance-none">
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <select value={filterRole} onChange={(e) => setFilterRole(e.target.value)}
          className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white appearance-none">
          <option value="all">All Roles</option>
          {roles.map(r => <option key={r.id} value={r.name}>{r.name}</option>)}
        </select>
        {schools.length > 0 && (
          <select value={filterSchool} onChange={(e) => setFilterSchool(e.target.value)}
            className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white appearance-none">
            <option value="all">All Schools</option>
            {schools.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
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
          <p className="text-gray-500 text-sm">No users found</p>
        </div>
      )}

      {/* Users Table */}
      {!loading && filtered.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">User</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Contact</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Role</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">School</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Last Login</th>
                  <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((user) => {
                  const sc = statusColor(user.status);
                  const superAdmin = isSuperAdmin(user);
                  return (
                    <tr
                      key={user.id}
                      className={`hover:bg-gray-50 transition-colors ${superAdmin ? 'bg-amber-50/40' : ''}`}
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="h-9 w-9 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
                            style={{ background: superAdmin ? 'linear-gradient(135deg, #f59e0b, #d97706)' : 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                          >
                            {user.name?.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-semibold text-gray-900">{user.name}</p>
                              {superAdmin && <Crown className="h-3.5 w-3.5 text-amber-500" />}
                            </div>
                            {user.delete_requested && (
                              <span className="text-xs text-red-500 font-medium">Delete Pending</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="space-y-1">
                          {user.email && (
                            <div className="flex items-center gap-1.5 text-xs text-gray-500">
                              <Mail className="h-3 w-3" />{user.email}
                            </div>
                          )}
                          <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <Phone className="h-3 w-3" />{user.mobile}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <Shield className="h-3.5 w-3.5 text-indigo-400" />
                          <span className="text-sm text-gray-700">{user.role_name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-gray-400" />
                          <span className="text-sm text-gray-600">{user.school_name || 'All Schools'}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full" style={{ background: sc.bg, color: sc.color }}>
                          {user.status}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                          <Clock className="h-3 w-3" />
                          {user.last_login ? new Date(user.last_login).toLocaleDateString('en-IN') : 'Never'}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {!superAdmin && (
                            <>
                              <button
                                onClick={() => openEdit(user)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-500 hover:bg-indigo-50 transition-colors"
                                title="Edit user"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              {user.status === 'active' && (
                                <button onClick={() => handleSuspend(user.id)}
                                  className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-50 transition-colors" title="Suspend user">
                                  <UserX className="h-4 w-4" />
                                </button>
                              )}
                              {user.status === 'suspended' && (
                                <button onClick={() => handleActivate(user.id)}
                                  className="p-1.5 rounded-lg text-green-500 hover:bg-green-50 transition-colors" title="Activate user">
                                  <UserCheck className="h-4 w-4" />
                                </button>
                              )}
                              {!user.delete_requested && (
                                <button onClick={() => handleDeleteRequest(user.id)}
                                  className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 transition-colors" title="Request delete">
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </>
                          )}
                          {superAdmin && (
                            <span className="text-xs text-amber-500 font-medium px-2 py-1 rounded-lg bg-amber-50">Protected</span>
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

      {/* Add / Edit User Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
          <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">{editingId ? 'Edit User' : 'Add New User'}</h2>
              <p className="text-sm text-gray-500 mt-0.5">
                {editingId ? 'Update user details' : 'User will receive login credentials'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Photo upload */}
              <div className="flex flex-col items-center gap-3">
                <div
                  className="h-20 w-20 rounded-full flex items-center justify-center overflow-hidden cursor-pointer border-2 border-dashed border-gray-200 hover:border-indigo-400 transition-colors"
                  style={{ background: photoPreview ? 'transparent' : '#f9fafb' }}
                  onClick={() => photoInputRef.current?.click()}
                >
                  {photoPreview
                    ? <img src={photoPreview} alt="preview" className="h-full w-full object-cover" />
                    : <Camera className="h-7 w-7 text-gray-300" />
                  }
                </div>
                <button type="button" onClick={() => photoInputRef.current?.click()}
                  className="text-xs text-indigo-600 hover:text-indigo-800">
                  {photoPreview ? 'Change photo' : 'Upload photo (optional)'}
                </button>
                <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
              </div>

              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={inputClass} placeholder="Rahul Sharma" required />
              </div>

              {/* Mobile + Email */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mobile *</label>
                  <input type="text" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                    className={inputClass} placeholder="9876543210" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={inputClass} placeholder="rahul@email.com" />
                </div>
              </div>

              {/* Role */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                <select value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })}
                  className={selectClass}>
                  <option value="">Select role</option>
                  {roles.filter(r => r.name !== 'Super Admin').map(r => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>

              {/* School (Super Admin only) */}
              {currentUser?.role === 'Super Admin' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">School</label>
                  <select value={form.school_id} onChange={(e) => setForm({ ...form, school_id: e.target.value })}
                    className={selectClass}>
                    <option value="">All Schools (Super Admin)</option>
                    {schools.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-700 border border-gray-200 hover:bg-gray-50 transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}>
                  {submitting ? (editingId ? 'Updating...' : 'Creating...') : (editingId ? 'Update User' : 'Create User')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Credentials Popup */}
      {credentials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="p-5 text-center" style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}>
              <CheckCircle className="h-10 w-10 text-white mx-auto mb-2" />
              <h2 className="text-lg font-bold text-white">User Created!</h2>
              <p className="text-sm text-indigo-200 mt-0.5">Share these credentials with the user</p>
            </div>

            <div className="p-5 space-y-3">
              <div className="rounded-xl bg-gray-50 border border-gray-100 p-4 space-y-2.5 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-gray-500 shrink-0">Login ID</span>
                  <span className="font-semibold text-gray-900 text-right break-all">{credentials.loginId}</span>
                </div>
                <div className="border-t border-gray-100" />
                <div className="flex items-start justify-between gap-2">
                  <span className="text-gray-500 shrink-0">Temp Password</span>
                  <span className="font-mono font-bold text-indigo-600 text-right">{credentials.password}</span>
                </div>
                <div className="border-t border-gray-100" />
                <div className="flex items-start justify-between gap-2">
                  <span className="text-gray-500 shrink-0">Login URL</span>
                  <span className="font-semibold text-gray-700 text-right text-xs">{typeof window !== 'undefined' ? window.location.origin : ''}/login</span>
                </div>
              </div>

              <p className="text-xs text-gray-400 text-center">
                Ask the user to change their password after first login.
              </p>

              <button
                onClick={copyCredentials}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-all"
                style={{ background: copied ? '#ecfdf5' : '#eef2ff', color: copied ? '#059669' : '#4f46e5' }}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied!' : 'Copy Credentials'}
              </button>

              <button
                onClick={() => { setCredentials(null); setCopied(false); }}
                className="w-full py-2.5 rounded-xl text-sm font-medium text-gray-600 border border-gray-200 hover:bg-gray-50 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Requests Modal */}
      {showDeleteRequests && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] overflow-y-auto shadow-xl">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Delete Requests</h2>
                <p className="text-sm text-gray-500 mt-0.5">{deleteRequests.length} pending request(s)</p>
              </div>
              <button onClick={() => setShowDeleteRequests(false)} className="text-gray-400 hover:text-gray-600">
                <XCircle className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-3">
              {deleteRequests.length === 0 && (
                <p className="text-center text-gray-400 text-sm py-8">No pending delete requests</p>
              )}
              {deleteRequests.map((req: any) => (
                <div key={req.id} className="flex items-center justify-between p-4 rounded-xl border border-gray-100 bg-gray-50">
                  <div>
                    <p className="font-semibold text-sm text-gray-900">{req.name}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{req.role_name} — {req.school_name || 'All Schools'}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Requested by: {req.requested_by_name} on {new Date(req.delete_requested_at).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleRejectDelete(req.id)}
                      className="p-2 rounded-lg text-green-500 hover:bg-green-50 transition-colors" title="Reject — reactivate user">
                      <CheckCircle className="h-5 w-5" />
                    </button>
                    <button onClick={() => handleApproveDelete(req.id)}
                      className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition-colors" title="Approve — permanently delete">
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

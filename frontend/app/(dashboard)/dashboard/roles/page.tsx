'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { useRouter } from 'next/navigation';
import {
  Plus, Search, Shield, Pencil, Trash2,
  Lock, Loader2, AlertCircle, X, Check
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface Role {
  id: number;
  name: string;
  is_fixed: boolean;
  school_ids: number[];
  school_names: string[];
  created_at: string;
}

interface School {
  id: number;
  name: string;
  is_active: boolean;
}

interface Permission {
  id: number;
  module: string;
  action: string;
  description: string;
}

export default function RolesPage() {
  const router = useRouter();
  const [roles, setRoles] = useState<Role[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showPermModal, setShowPermModal] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [rolePermissions, setRolePermissions] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [form, setForm] = useState({
    name: '',
    school_ids: [] as number[]
  });

  useEffect(() => {
    const user = getUser();
    if (user?.role !== 'Super Admin' && !can('roles', 'view')) {
      router.push('/dashboard');
      return;
    }
    setCurrentUser(user);
    fetchAll();
  }, []);

  const fetchAll = async () => {
    try {
      const [rolesRes, permsRes] = await Promise.all([
        api.get('/roles'),
        api.get('/permissions')
      ]);
      setRoles(rolesRes.data.roles);
      setPermissions(permsRes.data.permissions);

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

  const openCreateModal = () => {
    setEditMode(false);
    setSelectedRole(null);
    setForm({ name: '', school_ids: [] });
    setShowModal(true);
  };

  const openEditModal = (role: Role) => {
    setEditMode(true);
    setSelectedRole(role);
    setForm({
      name: role.name,
      school_ids: role.school_ids?.filter(id => id !== null) || []
    });
    setShowModal(true);
  };

  const openPermModal = async (role: Role) => {
    setSelectedRole(role);
    try {
      const res = await api.get(`/roles/${role.id}/permissions`);
      setRolePermissions(res.data.permissions.map((p: Permission) => p.id));
      setShowPermModal(true);
    } catch {
      toast.error('Failed to fetch permissions');
    }
  };

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editMode && selectedRole) {
        await api.put(`/roles/${selectedRole.id}`, form);
        toast.success('Role updated successfully!');
      } else {
        await api.post('/roles', form);
        toast.success('Role created successfully!');
      }
      setShowModal(false);
      fetchAll();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save role');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (role: Role) => {
    if (!confirm(`Delete role "${role.name}"? Make sure no users are assigned to this role.`)) return;
    try {
      await api.delete(`/roles/${role.id}`);
      toast.success('Role deleted successfully!');
      fetchAll();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to delete role');
    }
  };

  const handleSavePermissions = async () => {
    if (!selectedRole) return;
    setSubmitting(true);
    try {
      await api.post(`/roles/${selectedRole.id}/permissions`, {
        permission_ids: rolePermissions
      });
      toast.success('Permissions updated successfully!');
      setShowPermModal(false);
    } catch {
      toast.error('Failed to update permissions');
    } finally {
      setSubmitting(false);
    }
  };

  const togglePermission = (permId: number) => {
    setRolePermissions(prev =>
      prev.includes(permId)
        ? prev.filter(id => id !== permId)
        : [...prev, permId]
    );
  };

  const toggleSchool = (schoolId: number) => {
    setForm(prev => ({
      ...prev,
      school_ids: prev.school_ids.includes(schoolId)
        ? prev.school_ids.filter(id => id !== schoolId)
        : [...prev.school_ids, schoolId]
    }));
  };

  // Group permissions by module
  const groupedPermissions = permissions.reduce((acc, perm) => {
    if (!acc[perm.module]) acc[perm.module] = [];
    acc[perm.module].push(perm);
    return acc;
  }, {} as Record<string, Permission[]>);

  const filtered = roles.filter(r =>
    r.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Roles</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Manage roles and their permissions</p>
        </div>
        {currentUser?.role === 'Super Admin' && (
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
          >
            <Plus className="h-4 w-4" />
            Add Role
          </button>
        )}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          type="text"
          placeholder="Search roles..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-800"
        />
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        </div>
      )}

      {/* Roles Grid */}
      {!loading && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((role) => (
            <div
              key={role.id}
              className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 hover:shadow-md transition-shadow duration-200"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div
                    className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: role.is_fixed ? '#eef2ff' : '#f0fdf4' }}
                  >
                    {role.is_fixed
                      ? <Lock className="h-5 w-5 text-indigo-500" />
                      : <Shield className="h-5 w-5 text-green-500" />
                    }
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-white text-sm">{role.name}</h3>
                    <span
                      className="text-xs font-medium px-2 py-0.5 rounded-full mt-1 inline-block"
                      style={{
                        background: role.is_fixed ? '#eef2ff' : '#f0fdf4',
                        color: role.is_fixed ? '#4f46e5' : '#059669'
                      }}
                    >
                      {role.is_fixed ? 'Fixed' : 'Flexible'}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                {currentUser?.role === 'Super Admin' && (
                  <div className="flex gap-1">
                    {!role.is_fixed && (
                      <>
                        <button
                          onClick={() => openEditModal(role)}
                          className="p-1.5 rounded-lg text-indigo-400 hover:bg-indigo-50 transition-colors"
                          title="Edit role"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(role)}
                          className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 transition-colors"
                          title="Delete role"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => openPermModal(role)}
                      className="p-1.5 rounded-lg text-green-500 hover:bg-green-50 transition-colors"
                      title="Manage permissions"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Schools */}
              <div className="mt-3 pt-3 border-t border-gray-50 dark:border-gray-800">
                {role.is_fixed ? (
                  <p className="text-xs text-gray-400">Available in all schools</p>
                ) : (
                  <div>
                    <p className="text-xs text-gray-400 mb-1.5">Assigned schools:</p>
                    <div className="flex flex-wrap gap-1">
                      {role.school_names?.filter(n => n !== null).length > 0
                        ? role.school_names.filter(n => n !== null).map((name, i) => (
                          <span
                            key={i}
                            className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400"
                          >
                            {name}
                          </span>
                        ))
                        : <span className="text-xs text-gray-400">No schools assigned</span>
                      }
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Role Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-md shadow-xl">
            <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                  {editMode ? 'Edit Role' : 'Add New Role'}
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                  {editMode ? 'Update role details' : 'Create a new flexible role'}
                </p>
              </div>
              <button onClick={() => setShowModal(false)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Role Name *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. Librarian"
                  required
                />
              </div>

              {/* School selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Assign to Schools
                </label>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {schools.map(school => (
                    <label
                      key={school.id}
                      className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={form.school_ids.includes(school.id)}
                        onChange={() => toggleSchool(school.id)}
                        className="rounded text-indigo-600"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">{school.name}</span>
                      {!school.is_active && (
                        <span className="text-xs text-red-400 ml-auto">Inactive</span>
                      )}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-gray-400 mt-2">
                  Leave empty to assign to all schools
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  {submitting ? 'Saving...' : editMode ? 'Update Role' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Permissions Modal */}
      {showPermModal && selectedRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-xl">
            <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between sticky top-0 bg-white dark:bg-gray-900">
              <div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                  Permissions — {selectedRole.name}
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                  {rolePermissions.length} permissions selected
                </p>
              </div>
              <button onClick={() => setShowPermModal(false)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {Object.entries(groupedPermissions).map(([module, perms]) => (
                <div key={module}>
                  <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                    {module}
                  </h3>
                  <div className="space-y-2">
                    {perms.map(perm => (
                      <label
                        key={perm.id}
                        className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={rolePermissions.includes(perm.id)}
                          onChange={() => togglePermission(perm.id)}
                          className="rounded text-indigo-600"
                        />
                        <div>
                          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                            {perm.action.charAt(0).toUpperCase() + perm.action.slice(1)}
                          </p>
                          <p className="text-xs text-gray-400">{perm.description}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-6 border-t border-gray-100 dark:border-gray-800 flex gap-3 sticky bottom-0 bg-white dark:bg-gray-900">
              <button
                onClick={() => setShowPermModal(false)}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSavePermissions}
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
              >
                {submitting ? 'Saving...' : 'Save Permissions'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
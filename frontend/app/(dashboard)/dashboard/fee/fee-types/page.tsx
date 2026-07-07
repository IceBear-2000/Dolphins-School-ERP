'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { can } from '@/lib/permissions';
import { 
  Plus, Trash2, Pencil, Check, X, Lock, 
  ToggleLeft, ToggleRight, AlertCircle, 
  IndianRupee, Clock, Repeat, Loader2, Info
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface FeeType {
  id: number;
  name: string;
  code: string;
  category: string;
  frequency: string;
  is_system: boolean;
  is_active: boolean;
  structure_count: number;
}

export default function FeeTypesPage() {
  const [feeTypes, setFeeTypes] = useState<FeeType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  const [form, setForm] = useState({
    name: '',
    frequency: 'monthly'
  });

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    frequency: ''
  });

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  const fetchFeeTypes = async () => {
    setLoading(true);
    try {
      const res = await api.get('/fee/types');
      if (res.data.success) {
        setFeeTypes(res.data.feeTypes);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch fee types');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeeTypes();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/fee/types', form);
      if (res.data.success) {
        toast.success('Fee type created successfully');
        setForm({ name: '', frequency: 'monthly' });
        setShowAddForm(false);
        fetchFeeTypes();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to create fee type');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (type: FeeType) => {
    try {
      const res = await api.put(`/fee/types/${type.id}`, { is_active: !type.is_active });
      if (res.data.success) {
        toast.success(`Fee type ${!type.is_active ? 'activated' : 'deactivated'}`);
        fetchFeeTypes();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  const startEdit = (type: FeeType) => {
    setEditingId(type.id);
    setEditForm({ name: type.name, frequency: type.frequency });
  };

  const handleUpdate = async (id: number) => {
    setSubmitting(true);
    try {
      const res = await api.put(`/fee/types/${id}`, editForm);
      if (res.data.success) {
        toast.success('Fee type updated');
        setEditingId(null);
        fetchFeeTypes();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update fee type');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await api.delete(`/fee/types/${id}`);
      if (res.data.success) {
        toast.success('Fee type deleted');
        setDeleteConfirmId(null);
        fetchFeeTypes();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to delete fee type');
    }
  };

  const systemTypes = feeTypes.filter(t => t.is_system);
  const customTypes = feeTypes.filter(t => !t.is_system);

  const getBadgeColor = (code: string) => {
    switch (code) {
      case 'TUITION': return 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';
      case 'TRANSPORT': return 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
      case 'SPORTS': return 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300';
      case 'ADMISSION':     return 'bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300';
      case 'REGISTRATION':  return 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300';
      default: return 'bg-gray-50 text-gray-700 dark:bg-gray-900/30 dark:text-gray-300';
    }
  };

  const FrequencyDisplay = ({ frequency }: { frequency: string }) => {
    if (frequency === 'on_demand') {
      return (
        <div className="flex items-center gap-1.5 text-sm text-orange-600 dark:text-orange-400">
          <Clock className="h-3.5 w-3.5" />
          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-orange-50 dark:bg-orange-900/30">On Demand</span>
        </div>
      );
    }
    const labels: Record<string, string> = { monthly: 'Monthly', quarterly: 'Quarterly', one_time: 'One Time' };
    return (
      <div className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-300">
        <Clock className="h-3.5 w-3.5 text-gray-400" />
        <span>{labels[frequency] ?? frequency}</span>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Toaster position="top-right" />
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <IndianRupee className="h-6 w-6 text-indigo-600" />
            Fee Types
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Manage system and custom fee categories</p>
        </div>
        {can('fee', 'create') && (
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors text-sm font-medium"
          >
            {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showAddForm ? 'Cancel' : 'Add MISC Fee Type'}
          </button>
        )}
      </div>

      {/* Error Bar */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-lg p-4 flex items-center justify-between">
          <div className="flex items-center gap-3 text-red-700 dark:text-red-400">
            <AlertCircle className="h-5 w-5" />
            <p className="text-sm font-medium">{error}</p>
          </div>
          <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700">
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Add Form */}
      {showAddForm && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 animate-in fade-in slide-in-from-top-4 duration-200">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">New MISC Fee Type</h3>
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Fee Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                placeholder="e.g. Exam Fee"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Frequency</label>
              <select
                value={form.frequency}
                onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
              >
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="one_time">One Time</option>
                <option value="on_demand">On Demand</option>
              </select>
            </div>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors text-sm font-medium disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Save Fee Type'}
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 rounded-lg transition-colors text-sm font-medium"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Loading State */}
      {loading && !feeTypes.length ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
          <p className="mt-4 text-sm text-gray-500">Loading fee types...</p>
        </div>
      ) : (
        <div className="space-y-8">
          
          {/* System Fee Types */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-gray-400 dark:text-gray-500">
              <Lock className="h-4 w-4" />
              <h2 className="text-sm font-bold uppercase tracking-wider">System Fee Types</h2>
              <span className="text-[10px] bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded italic">Locked: Cannot be deleted</span>
            </div>
            
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700">
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">#</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Fee Type</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Frequency</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Structures</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase text-center">Status</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                    {systemTypes.map((type, idx) => (
                      <tr key={type.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-900/20 transition-colors">
                        <td className="px-6 py-4 text-sm text-gray-500">{idx + 1}</td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase ${getBadgeColor(type.code)}`}>
                            {type.name}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {editingId === type.id ? (
                            <select
                              value={editForm.frequency}
                              onChange={(e) => setEditForm({ ...editForm, frequency: e.target.value })}
                              className="px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm outline-none ring-1 ring-indigo-500"
                            >
                              <option value="monthly">Monthly</option>
                              <option value="quarterly">Quarterly</option>
                            </select>
                          ) : (
                            <FrequencyDisplay frequency={type.frequency} />
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-300">
                            <Repeat className="h-3.5 w-3.5 text-gray-400" />
                            {type.structure_count} Classes
                          </div>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${type.is_active ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'}`}>
                            {type.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {editingId === type.id ? (
                              <>
                                <button onClick={() => handleUpdate(type.id)} className="p-1.5 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/30 rounded-lg transition-colors">
                                  <Check className="h-4 w-4" />
                                </button>
                                <button onClick={() => setEditingId(null)} className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors">
                                  <X className="h-4 w-4" />
                                </button>
                              </>
                            ) : (
                              <>
                                {can('fee', 'edit') && (
                                  <>
                                    <button onClick={() => handleToggleActive(type)} className="p-1.5 text-gray-400 hover:text-indigo-600 transition-colors" title={type.is_active ? 'Deactivate' : 'Activate'}>
                                      {type.is_active ? <ToggleRight className="h-5 w-5 text-indigo-600" /> : <ToggleLeft className="h-5 w-5" />}
                                    </button>
                                    {!['ADMISSION', 'REGISTRATION'].includes(type.code) && (
                                      <button onClick={() => startEdit(type)} className="p-1.5 text-gray-400 hover:text-indigo-600 transition-colors" title="Edit Frequency">
                                        <Pencil className="h-4 w-4" />
                                      </button>
                                    )}
                                  </>
                                )}
                                <Lock className="h-4 w-4 text-gray-300 dark:text-gray-600 ml-1" />
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Custom MISC Fee Types */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-gray-400 dark:text-gray-500">
              <Plus className="h-4 w-4" />
              <h2 className="text-sm font-bold uppercase tracking-wider">Custom MISC Fee Types</h2>
            </div>
            
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
              {customTypes.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="h-12 w-12 bg-gray-50 dark:bg-gray-900 rounded-full flex items-center justify-center mb-3">
                    <IndianRupee className="h-6 w-6 text-gray-300" />
                  </div>
                  <p className="text-gray-500 dark:text-gray-400 text-sm">No custom fee types created yet</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700">
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">#</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Fee Type</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Frequency</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase text-center">Status</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                      {customTypes.map((type, idx) => (
                        <tr key={type.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-900/20 transition-colors">
                          <td className="px-6 py-4 text-sm text-gray-500">{idx + 1}</td>
                          <td className="px-6 py-4">
                            {editingId === type.id ? (
                              <input
                                type="text"
                                value={editForm.name}
                                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                className="px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm outline-none ring-1 ring-indigo-500 w-full max-w-[150px]"
                              />
                            ) : (
                              <span className="px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300">
                                {type.name}
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            {editingId === type.id ? (
                              <select
                                value={editForm.frequency}
                                onChange={(e) => setEditForm({ ...editForm, frequency: e.target.value })}
                                className="px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm outline-none ring-1 ring-indigo-500"
                              >
                                <option value="monthly">Monthly</option>
                                <option value="quarterly">Quarterly</option>
                                <option value="one_time">One Time</option>
                                <option value="on_demand">On Demand</option>
                              </select>
                            ) : (
                              <FrequencyDisplay frequency={type.frequency} />
                            )}
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${type.is_active ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'}`}>
                              {type.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {editingId === type.id ? (
                                <>
                                  <button onClick={() => handleUpdate(type.id)} className="p-1.5 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/30 rounded-lg transition-colors">
                                    <Check className="h-4 w-4" />
                                  </button>
                                  <button onClick={() => setEditingId(null)} className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors">
                                    <X className="h-4 w-4" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  {can('fee', 'edit') && (
                                    <>
                                      <button onClick={() => handleToggleActive(type)} className="p-1.5 text-gray-400 hover:text-indigo-600 transition-colors" title={type.is_active ? 'Deactivate' : 'Activate'}>
                                        {type.is_active ? <ToggleRight className="h-5 w-5 text-indigo-600" /> : <ToggleLeft className="h-5 w-5" />}
                                      </button>
                                      <button onClick={() => startEdit(type)} className="p-1.5 text-gray-400 hover:text-indigo-600 transition-colors" title="Edit">
                                        <Pencil className="h-4 w-4" />
                                      </button>
                                    </>
                                  )}
                                  {can('fee', 'delete') && (
                                    <div className="relative">
                                      {deleteConfirmId === type.id ? (
                                        <div className="absolute right-0 bottom-0 flex items-center bg-white dark:bg-gray-800 border border-red-200 dark:border-red-900/50 rounded-lg shadow-lg py-1 px-2 z-10 whitespace-nowrap gap-2">
                                          <span className="text-[10px] font-bold text-red-600 uppercase">Delete?</span>
                                          <button onClick={() => handleDelete(type.id)} className="text-green-600 hover:text-green-700"><Check className="h-3.5 w-3.5" /></button>
                                          <button onClick={() => setDeleteConfirmId(null)} className="text-red-600 hover:text-red-700"><X className="h-3.5 w-3.5" /></button>
                                        </div>
                                      ) : (
                                        <button onClick={() => setDeleteConfirmId(type.id)} className="p-1.5 text-gray-400 hover:text-red-600 transition-colors" title="Delete">
                                          <Trash2 className="h-4 w-4" />
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* Info Note */}
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-xl p-4 flex gap-3">
            <Info className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-blue-900 dark:text-blue-300 uppercase tracking-wide">System Info</p>
              <p className="text-xs text-blue-700 dark:text-blue-400 leading-relaxed">
                System fee types (Tuition, Transport, Sports, Admission) are auto-created for each school. 
                You can toggle their active status and change their frequency, but they cannot be renamed or deleted 
                as they are linked to core ERP functionality.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import api from '@/lib/api';
import { can } from '@/lib/permissions';
import {
  Truck, Plus, Pencil, Trash2, Check, X, Loader2,
  Search, ChevronDown, Info, AlertCircle, UserMinus,
  Users, MapPin, Bus,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

// ── Session helpers ────────────────────────────────────────────────────────────
function getCurrentSession() {
  const now = new Date();
  const year = now.getFullYear();
  const startYear = now.getMonth() >= 3 ? year : year - 1;
  return `${startYear}-${String(startYear + 1).slice(-2)}`;
}
function getSessionOptions() {
  const current = getCurrentSession();
  const startYear = parseInt(current.split('-')[0]);
  return Array.from({ length: 5 }, (_, i) => {
    const y = startYear - 2 + i;
    return `${y}-${String(y + 1).slice(-2)}`;
  });
}

// ── Types ──────────────────────────────────────────────────────────────────────
interface Slab {
  id: number;
  label: string;
  km_from: string;
  km_to: string | null;
  monthly_amount: string;
  is_active: boolean;
  student_count: string;
}

interface TransportStudent {
  id: number;
  student_id: number;
  full_name: string;
  enrollment_no: string;
  class_name: string;
  section_name: string;
  slab_id: number;
  slab_label: string;
  monthly_amount: string;
  pickup_point: string | null;
  vehicle_no: string | null;
}

interface StudentOption {
  id: number;
  full_name: string;
  enrollment_no: string;
  class_name: string;
  section_name: string;
}

// ── Input style ───────────────────────────────────────────────────────────────
const iCls = 'w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-sm outline-none focus:ring-2 focus:ring-indigo-500 transition-all';

// ─────────────────────────────────────────────────────────────────────────────
export default function TransportSetupPage() {
  const [activeTab, setActiveTab] = useState<'slabs' | 'students'>('slabs');
  const [session, setSession]     = useState(getCurrentSession());
  const sessionOptions            = useMemo(() => getSessionOptions(), []);

  // ── SLABS STATE ─────────────────────────────────────────────────────────────
  const [slabs, setSlabs]               = useState<Slab[]>([]);
  const [slabsLoading, setSlabsLoading] = useState(true);
  const [showAddSlab, setShowAddSlab]   = useState(false);
  const [addForm, setAddForm]           = useState({ label: '', km_from: '', km_to: '', monthly_amount: '' });
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [editingSlabId, setEditingSlabId] = useState<number | null>(null);
  const [editSlabForm, setEditSlabForm] = useState({ label: '', km_from: '', km_to: '', monthly_amount: '' });
  const [deleteConfirmSlabId, setDeleteConfirmSlabId] = useState<number | null>(null);

  // ── STUDENTS STATE ──────────────────────────────────────────────────────────
  const [transportStudents, setTransportStudents]   = useState<TransportStudent[]>([]);
  const [studentsLoading, setStudentsLoading]       = useState(false);
  const [search, setSearch]                         = useState('');
  const [filterSlab, setFilterSlab]                 = useState('');
  const [removeConfirmId, setRemoveConfirmId]       = useState<number | null>(null);
  const [removing, setRemoving]                     = useState(false);

  // Assign modal
  const [showAssignModal, setShowAssignModal]         = useState(false);
  const [assignSearch, setAssignSearch]               = useState('');
  const [assignSearchResults, setAssignSearchResults] = useState<StudentOption[]>([]);
  const [assignSearching, setAssignSearching]         = useState(false);
  const [selectedStudent, setSelectedStudent]         = useState<StudentOption | null>(null);
  const [assignForm, setAssignForm]                   = useState({ slab_id: '', pickup_point: '', vehicle_no: '' });
  const [assigning, setAssigning]                     = useState(false);

  // ── DATA FETCHING ────────────────────────────────────────────────────────────
  const fetchSlabs = useCallback(async () => {
    setSlabsLoading(true);
    try {
      const res = await api.get(`/fee/transport/slabs?session=${session}`);
      if (res.data.success) setSlabs(res.data.slabs);
    } catch {
      toast.error('Failed to load transport slabs');
    } finally {
      setSlabsLoading(false);
    }
  }, [session]);

  const fetchTransportStudents = useCallback(async () => {
    setStudentsLoading(true);
    try {
      const params = new URLSearchParams({ session });
      if (filterSlab) params.set('slab_id', filterSlab);
      if (search)     params.set('search', search);
      const res = await api.get(`/fee/transport/students?${params}`);
      if (res.data.success) setTransportStudents(res.data.students);
    } catch {
      toast.error('Failed to load transport students');
    } finally {
      setStudentsLoading(false);
    }
  }, [session, filterSlab, search]);

  useEffect(() => { fetchSlabs(); }, [fetchSlabs]);
  useEffect(() => {
    if (activeTab === 'students') fetchTransportStudents();
  }, [activeTab, fetchTransportStudents]);

  // ── SLAB ACTIONS ─────────────────────────────────────────────────────────────
  const handleAddSlab = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddSubmitting(true);
    try {
      const res = await api.post('/fee/transport/slabs', {
        session,
        label:          addForm.label.trim() || undefined,
        km_from:        addForm.km_from,
        km_to:          addForm.km_to || null,
        monthly_amount: addForm.monthly_amount,
      });
      if (res.data.success) {
        toast.success('Slab added');
        setAddForm({ label: '', km_from: '', km_to: '', monthly_amount: '' });
        setShowAddSlab(false);
        fetchSlabs();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to add slab');
    } finally {
      setAddSubmitting(false);
    }
  };

  const startEditSlab = (s: Slab) => {
    setEditingSlabId(s.id);
    setEditSlabForm({
      label:          s.label,
      km_from:        s.km_from,
      km_to:          s.km_to ?? '',
      monthly_amount: s.monthly_amount,
    });
  };

  const handleUpdateSlab = async (id: number) => {
    try {
      const res = await api.put(`/fee/transport/slabs/${id}`, {
        label:          editSlabForm.label,
        km_from:        editSlabForm.km_from,
        km_to:          editSlabForm.km_to || null,
        monthly_amount: editSlabForm.monthly_amount,
      });
      if (res.data.success) {
        toast.success('Slab updated');
        setEditingSlabId(null);
        fetchSlabs();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update slab');
    }
  };

  const handleToggleSlabActive = async (s: Slab) => {
    try {
      const res = await api.put(`/fee/transport/slabs/${s.id}`, { is_active: !s.is_active });
      if (res.data.success) {
        toast.success(s.is_active ? 'Slab deactivated' : 'Slab activated');
        fetchSlabs();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update slab');
    }
  };

  const handleDeleteSlab = async (id: number) => {
    try {
      const res = await api.delete(`/fee/transport/slabs/${id}`);
      if (res.data.success) {
        toast.success('Slab deleted');
        setDeleteConfirmSlabId(null);
        fetchSlabs();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to delete slab');
      setDeleteConfirmSlabId(null);
    }
  };

  // ── ASSIGN STUDENT ───────────────────────────────────────────────────────────
  const searchStudentsForAssign = async (q: string) => {
    setAssignSearching(true);
    try {
      const res = await api.get(`/students?search=${encodeURIComponent(q)}&limit=10`);
      const all: StudentOption[] = (res.data.students || []);
      // Exclude already-assigned students this session
      const assignedIds = new Set(transportStudents.map(s => s.student_id));
      setAssignSearchResults(all.filter(s => !assignedIds.has(s.id)));
    } catch {
      setAssignSearchResults([]);
    } finally {
      setAssignSearching(false);
    }
  };

  useEffect(() => {
    if (!assignSearch.trim()) { setAssignSearchResults([]); return; }
    const t = setTimeout(() => searchStudentsForAssign(assignSearch), 300);
    return () => clearTimeout(t);
  }, [assignSearch]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !assignForm.slab_id) {
      toast.error('Select a student and slab');
      return;
    }
    setAssigning(true);
    try {
      const res = await api.post('/fee/transport/assign', {
        student_id:   selectedStudent.id,
        slab_id:      assignForm.slab_id,
        session,
        pickup_point: assignForm.pickup_point || undefined,
        vehicle_no:   assignForm.vehicle_no || undefined,
      });
      if (res.data.success) {
        toast.success(`${selectedStudent.full_name} assigned to transport`);
        setShowAssignModal(false);
        setSelectedStudent(null);
        setAssignSearch('');
        setAssignForm({ slab_id: '', pickup_point: '', vehicle_no: '' });
        fetchSlabs();
        fetchTransportStudents();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to assign');
    } finally {
      setAssigning(false);
    }
  };

  const handleRemove = async (studentId: number) => {
    setRemoving(true);
    try {
      const res = await api.delete(`/fee/transport/students/${studentId}?session=${session}`);
      if (res.data.success) {
        toast.success('Student removed from transport');
        setRemoveConfirmId(null);
        fetchSlabs();
        fetchTransportStudents();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to remove');
    } finally {
      setRemoving(false);
    }
  };

  // ── RENDER SLABS TAB ─────────────────────────────────────────────────────────
  const SlabsTab = () => (
    <div className="space-y-4">
      {/* Add Slab form */}
      {showAddSlab && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-indigo-100 dark:border-indigo-800 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-4">New Transport Slab</h3>
          <form onSubmit={handleAddSlab} className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1 block">Label (optional)</label>
              <input className={iCls} value={addForm.label} onChange={e => setAddForm(p => ({ ...p, label: e.target.value }))} placeholder="e.g. 0-3 km" />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1 block">From (km) *</label>
              <input type="number" min="0" step="0.1" className={iCls} required value={addForm.km_from} onChange={e => setAddForm(p => ({ ...p, km_from: e.target.value }))} placeholder="0" />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1 block">To (km)</label>
              <input type="number" min="0" step="0.1" className={iCls} value={addForm.km_to} onChange={e => setAddForm(p => ({ ...p, km_to: e.target.value }))} placeholder="Leave blank for X+" />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1 block">Amount (₹/mo) *</label>
              <input type="number" min="1" className={iCls} required value={addForm.monthly_amount} onChange={e => setAddForm(p => ({ ...p, monthly_amount: e.target.value }))} placeholder="500" />
            </div>
            <div className="sm:col-span-5 flex gap-2 justify-end">
              <button type="button" onClick={() => setShowAddSlab(false)} className="px-4 py-2 text-sm rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">Cancel</button>
              <button type="submit" disabled={addSubmitting} className="px-4 py-2 text-sm rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-colors disabled:opacity-50">
                {addSubmitting ? 'Saving…' : 'Save Slab'}
              </button>
            </div>
          </form>
          {/* hint */}
          <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-900/50 rounded-lg border border-gray-100 dark:border-gray-700">
            <p className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 uppercase mb-1">Example slabs</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">0–3 km → ₹500/mo &nbsp;|&nbsp; 3–6 km → ₹800/mo &nbsp;|&nbsp; 6–10 km → ₹1200/mo &nbsp;|&nbsp; 10+ km → ₹1600/mo</p>
          </div>
        </div>
      )}

      {/* Slabs table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {slabsLoading ? (
          <div className="flex items-center justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-indigo-500" /></div>
        ) : slabs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <Truck className="h-10 w-10 text-gray-200 dark:text-gray-700 mb-3" />
            <p className="text-gray-500 dark:text-gray-400 font-medium">No transport slabs configured</p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Add slabs to define distance-wise fee amounts</p>
            {can('fee', 'create') && (
              <button onClick={() => setShowAddSlab(true)} className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm rounded-lg font-medium transition-colors">
                Add First Slab
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">#</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">Label</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">From (km)</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">To (km)</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">Monthly (₹)</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">Students</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase text-center">Status</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                {slabs.map((slab, idx) => {
                  const count = parseInt(slab.student_count);
                  const isEditing = editingSlabId === slab.id;
                  return (
                    <tr key={slab.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-900/20 transition-colors">
                      <td className="px-5 py-3.5 text-sm text-gray-500">{idx + 1}</td>
                      <td className="px-5 py-3.5">
                        {isEditing
                          ? <input className={iCls} value={editSlabForm.label} onChange={e => setEditSlabForm(p => ({ ...p, label: e.target.value }))} />
                          : <span className="font-medium text-sm text-gray-900 dark:text-gray-100">{slab.label}</span>
                        }
                      </td>
                      <td className="px-5 py-3.5 text-sm text-gray-600 dark:text-gray-300">
                        {isEditing && count === 0
                          ? <input type="number" min="0" step="0.1" className={`${iCls} w-24`} value={editSlabForm.km_from} onChange={e => setEditSlabForm(p => ({ ...p, km_from: e.target.value }))} />
                          : parseFloat(slab.km_from)
                        }
                      </td>
                      <td className="px-5 py-3.5 text-sm text-gray-600 dark:text-gray-300">
                        {isEditing && count === 0
                          ? <input type="number" min="0" step="0.1" className={`${iCls} w-24`} value={editSlabForm.km_to} onChange={e => setEditSlabForm(p => ({ ...p, km_to: e.target.value }))} placeholder="—" />
                          : slab.km_to ? parseFloat(slab.km_to) : <span className="text-gray-400">—</span>
                        }
                      </td>
                      <td className="px-5 py-3.5">
                        {isEditing && count === 0
                          ? <input type="number" min="1" className={`${iCls} w-28`} value={editSlabForm.monthly_amount} onChange={e => setEditSlabForm(p => ({ ...p, monthly_amount: e.target.value }))} />
                          : <span className="font-semibold text-sm text-gray-900 dark:text-gray-100">₹{Math.round(parseFloat(slab.monthly_amount)).toLocaleString()}</span>
                        }
                      </td>
                      <td className="px-5 py-3.5">
                        <button onClick={() => { setFilterSlab(slab.id.toString()); setActiveTab('students'); }} className="flex items-center gap-1 text-sm text-indigo-600 dark:text-indigo-400 hover:underline">
                          <Users className="h-3.5 w-3.5" />
                          {count}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${slab.is_active ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'}`}>
                          {slab.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {isEditing ? (
                            <>
                              <button onClick={() => handleUpdateSlab(slab.id)} className="p-1.5 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/30 rounded-lg"><Check className="h-4 w-4" /></button>
                              <button onClick={() => setEditingSlabId(null)} className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg"><X className="h-4 w-4" /></button>
                            </>
                          ) : (
                            <>
                              {can('fee', 'edit') && (
                                <>
                                  <button onClick={() => handleToggleSlabActive(slab)} title={slab.is_active ? 'Deactivate' : 'Activate'} className="p-1.5 text-gray-400 hover:text-indigo-600 transition-colors rounded-lg">
                                    {slab.is_active
                                      ? <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="5" width="22" height="14" rx="7"/><circle cx="16" cy="12" r="3" fill="currentColor"/></svg>
                                      : <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="5" width="22" height="14" rx="7"/><circle cx="8" cy="12" r="3" fill="currentColor"/></svg>
                                    }
                                  </button>
                                  <button onClick={() => startEditSlab(slab)} className="p-1.5 text-gray-400 hover:text-indigo-600 transition-colors rounded-lg" title="Edit">
                                    <Pencil className="h-4 w-4" />
                                  </button>
                                </>
                              )}
                              {can('fee', 'delete') && (
                                <div className="relative">
                                  {deleteConfirmSlabId === slab.id ? (
                                    <div className="absolute right-0 bottom-full mb-1 flex items-center bg-white dark:bg-gray-800 border border-red-200 dark:border-red-800 rounded-lg shadow-lg py-1 px-2 z-10 whitespace-nowrap gap-2">
                                      <span className="text-[10px] font-bold text-red-600 uppercase">Delete?</span>
                                      <button onClick={() => handleDeleteSlab(slab.id)} className="text-green-600 hover:text-green-700"><Check className="h-3.5 w-3.5" /></button>
                                      <button onClick={() => setDeleteConfirmSlabId(null)} className="text-red-600 hover:text-red-700"><X className="h-3.5 w-3.5" /></button>
                                    </div>
                                  ) : (
                                    <button
                                      onClick={() => count > 0 ? toast.error(`Cannot delete — ${count} student(s) assigned`) : setDeleteConfirmSlabId(slab.id)}
                                      className={`p-1.5 rounded-lg transition-colors ${count > 0 ? 'text-gray-200 dark:text-gray-700 cursor-not-allowed' : 'text-gray-400 hover:text-red-600'}`}
                                      title={count > 0 ? `Cannot delete — ${count} students assigned` : 'Delete slab'}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                        {isEditing && count > 0 && (
                          <p className="text-[10px] text-amber-600 dark:text-amber-400 text-right mt-1 whitespace-nowrap">{count} students — amount only</p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );

  // ── RENDER STUDENTS TAB ──────────────────────────────────────────────────────
  const StudentsTab = () => (
    <div className="space-y-4">
      {/* Assign modal */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 dark:bg-black/60">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md border border-gray-100 dark:border-gray-700">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
              <h3 className="font-semibold text-gray-900 dark:text-gray-100">Assign Student to Transport</h3>
              <button onClick={() => { setShowAssignModal(false); setSelectedStudent(null); setAssignSearch(''); }} className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleAssign} className="p-6 space-y-4">
              {/* Student search */}
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase block mb-1">Search Student *</label>
                {selectedStudent ? (
                  <div className="flex items-center justify-between p-3 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg border border-indigo-200 dark:border-indigo-700">
                    <div>
                      <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{selectedStudent.full_name}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{selectedStudent.enrollment_no} · {selectedStudent.class_name} {selectedStudent.section_name}</p>
                    </div>
                    <button type="button" onClick={() => setSelectedStudent(null)} className="text-gray-400 hover:text-red-500"><X className="h-4 w-4" /></button>
                  </div>
                ) : (
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      value={assignSearch}
                      onChange={e => setAssignSearch(e.target.value)}
                      placeholder="Type student name or enrollment no…"
                      className={`${iCls} pl-9`}
                    />
                    {assignSearching && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-gray-400" />}
                    {assignSearchResults.length > 0 && (
                      <div className="absolute top-full left-0 right-0 z-10 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg overflow-hidden max-h-48 overflow-y-auto">
                        {assignSearchResults.map(s => (
                          <button key={s.id} type="button" onClick={() => { setSelectedStudent(s); setAssignSearch(''); setAssignSearchResults([]); }}
                            className="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                            <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{s.full_name}</p>
                            <p className="text-xs text-gray-400">{s.enrollment_no} · {s.class_name} {s.section_name}</p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Slab */}
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase block mb-1">Transport Slab *</label>
                <select required value={assignForm.slab_id} onChange={e => setAssignForm(p => ({ ...p, slab_id: e.target.value }))} className={iCls}>
                  <option value="">Select slab</option>
                  {slabs.filter(s => s.is_active).map(s => (
                    <option key={s.id} value={s.id}>{s.label} — ₹{Math.round(parseFloat(s.monthly_amount)).toLocaleString()}/mo</option>
                  ))}
                </select>
              </div>

              {/* Pickup point */}
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase block mb-1">Pickup Point</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input value={assignForm.pickup_point} onChange={e => setAssignForm(p => ({ ...p, pickup_point: e.target.value }))} placeholder="e.g. Main Road Bus Stop" className={`${iCls} pl-9`} />
                </div>
              </div>

              {/* Vehicle no */}
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase block mb-1">Vehicle No</label>
                <input value={assignForm.vehicle_no} onChange={e => setAssignForm(p => ({ ...p, vehicle_no: e.target.value }))} placeholder="e.g. RJ14 AB 1234" className={iCls} />
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => { setShowAssignModal(false); setSelectedStudent(null); setAssignSearch(''); }} className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">Cancel</button>
                <button type="submit" disabled={assigning || !selectedStudent} className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition-colors disabled:opacity-50">
                  {assigning ? 'Assigning…' : 'Assign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or enrollment no…" className={`${iCls} pl-9`} onKeyDown={e => e.key === 'Enter' && fetchTransportStudents()} />
        </div>
        <div className="relative">
          <select value={filterSlab} onChange={e => setFilterSlab(e.target.value)} className={`${iCls} pr-8 appearance-none`}>
            <option value="">All Slabs</option>
            {slabs.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
        </div>
        <button onClick={fetchTransportStudents} className="px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 rounded-lg text-sm font-medium transition-colors">
          Search
        </button>
      </div>

      {/* Students table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {studentsLoading ? (
          <div className="flex items-center justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-indigo-500" /></div>
        ) : transportStudents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Users className="h-10 w-10 text-gray-200 dark:text-gray-700 mb-3" />
            <p className="text-gray-500 dark:text-gray-400 font-medium">No students assigned to transport</p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Use the Assign Student button to add students</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">Enrollment No</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">Student Name</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">Class</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">Slab</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">Monthly (₹)</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">Pickup Point</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">Vehicle No</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                {transportStudents.map(st => (
                  <tr key={st.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-900/20 transition-colors">
                    <td className="px-5 py-3.5 text-sm font-mono text-gray-600 dark:text-gray-300">{st.enrollment_no || '—'}</td>
                    <td className="px-5 py-3.5 text-sm font-medium text-gray-900 dark:text-gray-100">{st.full_name}</td>
                    <td className="px-5 py-3.5 text-sm text-gray-600 dark:text-gray-300">{st.class_name} {st.section_name}</td>
                    <td className="px-5 py-3.5">
                      <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-semibold rounded-full">{st.slab_label}</span>
                    </td>
                    <td className="px-5 py-3.5 text-sm font-semibold text-gray-900 dark:text-gray-100">₹{Math.round(parseFloat(st.monthly_amount)).toLocaleString()}</td>
                    <td className="px-5 py-3.5 text-sm text-gray-600 dark:text-gray-300">{st.pickup_point || <span className="text-gray-400">—</span>}</td>
                    <td className="px-5 py-3.5 text-sm text-gray-600 dark:text-gray-300">{st.vehicle_no || <span className="text-gray-400">—</span>}</td>
                    <td className="px-5 py-3.5 text-right">
                      {can('fee', 'edit') && (
                        <div className="relative inline-block">
                          {removeConfirmId === st.student_id ? (
                            <div className="flex items-center gap-2 bg-white dark:bg-gray-800 border border-red-200 dark:border-red-800 rounded-lg shadow py-1 px-2 z-10 whitespace-nowrap">
                              <span className="text-[10px] font-bold text-red-600 uppercase">Remove?</span>
                              <button onClick={() => handleRemove(st.student_id)} disabled={removing} className="text-green-600 hover:text-green-700 disabled:opacity-50"><Check className="h-3.5 w-3.5" /></button>
                              <button onClick={() => setRemoveConfirmId(null)} className="text-red-600 hover:text-red-700"><X className="h-3.5 w-3.5" /></button>
                            </div>
                          ) : (
                            <button onClick={() => setRemoveConfirmId(st.student_id)} className="p-1.5 text-gray-400 hover:text-red-600 transition-colors rounded-lg" title="Remove from Transport">
                              <UserMinus className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );

  // ── MAIN RENDER ───────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <Toaster position="top-right" />

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <Truck className="h-6 w-6 text-indigo-600" />
            Transport Fee Setup
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Manage distance slabs and student transport assignments</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Session selector */}
          <div className="relative">
            <select value={session} onChange={e => setSession(e.target.value)} className="appearance-none pl-4 pr-9 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm font-semibold focus:ring-2 focus:ring-indigo-500 outline-none">
              {sessionOptions.map(o => <option key={o} value={o}>Session {o}</option>)}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          </div>
          {/* Action button */}
          {activeTab === 'slabs' && can('fee', 'create') && (
            <button onClick={() => setShowAddSlab(v => !v)} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm rounded-lg font-medium transition-colors">
              {showAddSlab ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {showAddSlab ? 'Cancel' : 'Add Slab'}
            </button>
          )}
          {activeTab === 'students' && can('fee', 'edit') && (
            <button onClick={() => { setShowAssignModal(true); fetchTransportStudents(); }} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm rounded-lg font-medium transition-colors">
              <Plus className="h-4 w-4" />
              Assign Student
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 dark:bg-gray-800/60 rounded-xl p-1 w-fit">
        {([['slabs', 'Distance Slabs', Truck], ['students', 'Transport Students', Users]] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === key
                ? 'bg-white dark:bg-gray-700 text-indigo-700 dark:text-indigo-300 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
            {key === 'slabs' && slabs.length > 0 && (
              <span className="ml-1 text-[10px] font-bold bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.5 rounded-full">{slabs.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'slabs'    && <SlabsTab />}
      {activeTab === 'students' && <StudentsTab />}
    </div>
  );
}

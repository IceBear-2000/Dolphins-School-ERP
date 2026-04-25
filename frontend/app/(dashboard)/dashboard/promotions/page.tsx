'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import api from '@/lib/api';
import {
  TrendingUp, AlertTriangle, ChevronRight, ChevronLeft,
  Loader2, CheckSquare, Square, Users, GraduationCap,
  ArrowRight, CheckCircle2, RotateCcw, UserX, UserCheck,
  Info, Layers,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface ClassItem {
  class_id: number;
  class_name: string;
  display_order: number;
  total_students: number;
  active_students: number;
}

interface SectionItem {
  id: number;
  name: string;
  class_id: number;
}

interface Student {
  id: number;
  first_name: string;
  last_name: string;
  enrollment_no: string;
  sr_no: string;
  section_name: string;
  section_id: number;
  class_name: string;
  class_id: number;
  status: string;
  gender: string;
  photo: string;
  academic_year: string;
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

function getDefaultYear() {
  const now = new Date();
  const sy  = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${sy}-${String(sy + 1).slice(2)}`;
}

function nextAcademicYear(y: string) {
  const match = y.match(/^(\d{4})-(\d{2})$/);
  if (!match) return y;
  const startYear = parseInt(match[1]) + 1;
  return `${startYear}-${String(startYear + 1).slice(2)}`;
}

const ACADEMIC_YEARS = Array.from({ length: 8 }, (_, i) => {
  const sy = 2022 + i;
  return `${sy}-${String(sy + 1).slice(2)}`;
});

function Avatar({ photo, first, last }: { photo?: string; first: string; last?: string }) {
  const initials = `${first?.[0] || ''}${last?.[0] || ''}`.toUpperCase() || '?';
  const palette  = ['#4f46e5', '#7c3aed', '#0891b2', '#059669', '#d97706', '#dc2626'];
  const bg       = palette[(first?.charCodeAt(0) || 0) % palette.length];
  if (photo) return <img src={photo} alt={first} className="h-8 w-8 rounded-full object-cover flex-shrink-0" />;
  return (
    <div className="h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold" style={{ background: bg }}>
      {initials}
    </div>
  );
}

const STEP_LABELS = ['Select Class', 'Select Students', 'Set Destination', 'Confirm'];

// ─── Component ─────────────────────────────────────────────────────────────────

export default function PromotionsPage() {
  const [activeTab, setActiveTab] = useState<'promote' | 'detained'>('promote');

  // promotion data
  const [sourceYear, setSourceYear]   = useState(getDefaultYear());
  const [classes,    setClasses]      = useState<ClassItem[]>([]);
  const [sections,   setSections]     = useState<SectionItem[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);

  // step state
  const [step, setStep] = useState(1);

  // step 1
  const [selectedClass, setSelectedClass] = useState<ClassItem | null>(null);

  // step 2
  const [students,        setStudents]        = useState<Student[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [selectedIds,     setSelectedIds]     = useState<Set<number>>(new Set());

  // step 3
  const [toClassId,      setToClassId]      = useState('');
  const [toSectionId,    setToSectionId]    = useState('');
  const [newYear,        setNewYear]        = useState('');
  const [destSections,   setDestSections]   = useState<SectionItem[]>([]);

  // step 4 / confirm
  const [showConfirm,   setShowConfirm]   = useState(false);
  const [confirmAction, setConfirmAction] = useState<'promote' | 'detain'>('promote');
  const [executing,     setExecuting]     = useState(false);
  const [result,        setResult]        = useState<{ count: number; action: string } | null>(null);

  // detained tab
  const [detainedStudents,    setDetainedStudents]    = useState<Student[]>([]);
  const [loadingDetained,     setLoadingDetained]     = useState(false);
  const [detainedSelectedIds, setDetainedSelectedIds] = useState<Set<number>>(new Set());
  const [detainedYear,        setDetainedYear]        = useState(getDefaultYear());
  const [reactivating,        setReactivating]        = useState(false);

  // ── fetch classes ──────────────────────────────────────────────────────────

  const fetchClasses = useCallback(async () => {
    setLoadingClasses(true);
    try {
      const res = await api.get('/promotions', {
        params: { academic_year: sourceYear },
      });
      setClasses(res.data.classes ?? []);
    } catch {
      toast.error('Failed to load classes');
    } finally {
      setLoadingClasses(false);
    }
  }, [sourceYear]);

  // ── fetch all sections ─────────────────────────────────────────────────────

  const fetchSections = useCallback(async () => {
    try {
      const res = await api.get('/classes/sections');
      setSections(res.data.sections ?? []);
    } catch {
      // non-critical
    }
  }, []);

  useEffect(() => {
    fetchClasses();
    fetchSections();
  }, [fetchClasses, fetchSections]);

  // ── fetch students for selected class ──────────────────────────────────────

  const fetchStudents = useCallback(async (classId: number) => {
    setLoadingStudents(true);
    setStudents([]);
    setSelectedIds(new Set());
    try {
      const res = await api.get('/students', {
        params: { class_id: classId, academic_year: sourceYear, limit: 500, page: 1 },
      });
      const all: Student[] = res.data.students ?? [];
      setStudents(all);
      // auto-select active students
      setSelectedIds(new Set(all.filter(s => s.status === 'active').map(s => s.id)));
    } catch {
      toast.error('Failed to load students');
    } finally {
      setLoadingStudents(false);
    }
  }, [sourceYear]);

  // update dest sections whenever toClassId changes
  useEffect(() => {
    if (toClassId) {
      setDestSections(sections.filter(s => s.class_id === parseInt(toClassId)));
      setToSectionId('');
    }
  }, [toClassId, sections]);

  // update newYear whenever sourceYear changes
  useEffect(() => {
    setNewYear(nextAcademicYear(sourceYear));
  }, [sourceYear]);

  // ── fetch detained students ────────────────────────────────────────────────

  const fetchDetained = useCallback(async () => {
    setLoadingDetained(true);
    setDetainedStudents([]);
    setDetainedSelectedIds(new Set());
    try {
      const res = await api.get('/students', {
        params: { status: 'detained', academic_year: detainedYear, limit: 500, page: 1 },
      });
      setDetainedStudents(res.data.students ?? []);
    } catch {
      toast.error('Failed to load detained students');
    } finally {
      setLoadingDetained(false);
    }
  }, [detainedYear]);

  useEffect(() => {
    if (activeTab === 'detained') fetchDetained();
  }, [activeTab, fetchDetained]);

  // ── step handlers ──────────────────────────────────────────────────────────

  const handleSelectClass = (cls: ClassItem) => {
    setSelectedClass(cls);
    setStep(2);
    fetchStudents(cls.class_id);
  };

  const handleBack = () => {
    if (step > 1) setStep(s => s - 1);
    if (step === 2) { setSelectedClass(null); setStudents([]); setSelectedIds(new Set()); }
    if (step === 3) { setToClassId(''); setToSectionId(''); }
  };

  const toggleAll = () => {
    const active = students.filter(s => s.status === 'active');
    if (selectedIds.size === active.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(active.map(s => s.id)));
    }
  };

  const toggleOne = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  // ── execute promotion ──────────────────────────────────────────────────────

  const handleExecute = async () => {
    setShowConfirm(false);
    setExecuting(true);
    try {
      if (confirmAction === 'promote') {
        const res = await api.post('/promotions/promote', {
          from_class_id:  selectedClass?.class_id,
          to_class_id:    parseInt(toClassId),
          to_section_id:  toSectionId ? parseInt(toSectionId) : null,
          student_ids:    Array.from(selectedIds),
          new_academic_year: newYear,
        });
        setResult({ count: res.data.promoted_count, action: 'promoted' });
        toast.success(res.data.message);
      } else {
        const res = await api.post('/promotions/detain', {
          student_ids:  Array.from(selectedIds),
          academic_year: sourceYear,
        });
        setResult({ count: selectedIds.size, action: 'detained' });
        toast.success(res.data.message);
      }
      setStep(5); // results step
      fetchClasses();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Operation failed');
    } finally {
      setExecuting(false);
    }
  };

  // ── reactivate detained students ───────────────────────────────────────────

  const handleReactivate = async () => {
    if (detainedSelectedIds.size === 0) return toast.error('Select students to reactivate');
    setReactivating(true);
    try {
      for (const id of detainedSelectedIds) {
        await api.patch(`/students/${id}/status`, { status: 'active' });
      }
      toast.success(`${detainedSelectedIds.size} student(s) reactivated`);
      fetchDetained();
    } catch {
      toast.error('Failed to reactivate students');
    } finally {
      setReactivating(false);
    }
  };

  // ── derived ────────────────────────────────────────────────────────────────

  const activeStudents   = students.filter(s => s.status === 'active');
  const detainedInClass  = students.filter(s => s.status === 'detained');
  const toClass          = classes.find(c => c.class_id === parseInt(toClassId));
  const allActiveChecked = activeStudents.length > 0 && selectedIds.size === activeStudents.length;
  const someChecked      = selectedIds.size > 0 && !allActiveChecked;

  const canGoStep3 = selectedIds.size > 0;
  const canGoStep4 = toClassId && newYear;

  // ─── render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Student Promotions</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Promote students to the next class for a new academic year</p>
        </div>
        <select
          value={sourceYear}
          onChange={e => { setSourceYear(e.target.value); setStep(1); setSelectedClass(null); setResult(null); }}
          className="px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {ACADEMIC_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {/* Warning banner */}
      <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
        <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Caution: This action cannot be undone</p>
          <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
            Promoting students will update their class, section and academic year permanently. Please review your selection carefully before confirming.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 dark:border-gray-700">
        {[
          { key: 'promote',  label: 'Promote Students', icon: TrendingUp },
          { key: 'detained', label: 'Detained Students', icon: UserX },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as any)}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === key
                ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* ── PROMOTE TAB ─────────────────────────────────────────────────────────── */}
      {activeTab === 'promote' && (
        <>
          {/* Progress indicator (steps 1–4) */}
          {step < 5 && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm p-5">
              <div className="flex items-center gap-0">
                {STEP_LABELS.map((label, i) => {
                  const n       = i + 1;
                  const done    = step > n;
                  const current = step === n;
                  return (
                    <div key={n} className="flex items-center flex-1 last:flex-none">
                      <div className="flex flex-col items-center gap-1">
                        <div className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all ${
                          done    ? 'bg-indigo-600 border-indigo-600 text-white' :
                          current ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20' :
                                    'border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500'
                        }`}>
                          {done ? <CheckCircle2 className="h-4 w-4" /> : n}
                        </div>
                        <span className={`text-xs font-medium whitespace-nowrap ${
                          current ? 'text-indigo-600 dark:text-indigo-400' :
                          done    ? 'text-gray-600 dark:text-gray-300' :
                                    'text-gray-400 dark:text-gray-500'
                        }`}>{label}</span>
                      </div>
                      {i < STEP_LABELS.length - 1 && (
                        <div className={`h-0.5 flex-1 mx-2 mb-5 transition-all ${done ? 'bg-indigo-500' : 'bg-gray-200 dark:bg-gray-700'}`} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── STEP 1: Select Class ── */}
          {step === 1 && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
              <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800">
                <h2 className="font-semibold text-gray-900 dark:text-white">Step 1 — Select Source Class</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Choose the class whose students you want to promote (Academic Year: {sourceYear})</p>
              </div>

              {loadingClasses ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
                </div>
              ) : classes.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <GraduationCap className="h-10 w-10 text-gray-200 dark:text-gray-700 mb-3" />
                  <p className="text-sm text-gray-500 dark:text-gray-400">No classes found for {sourceYear}</p>
                </div>
              ) : (
                <div className="p-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                  {classes.map(cls => (
                    <button
                      key={cls.class_id}
                      onClick={() => handleSelectClass(cls)}
                      className={`relative flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all hover:shadow-md active:scale-95 ${
                        selectedClass?.class_id === cls.class_id
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                          : 'border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-600 bg-gray-50 dark:bg-gray-800'
                      }`}
                    >
                      <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${
                        selectedClass?.class_id === cls.class_id
                          ? 'bg-indigo-100 dark:bg-indigo-800'
                          : 'bg-gray-100 dark:bg-gray-700'
                      }`}>
                        <Layers className={`h-6 w-6 ${
                          selectedClass?.class_id === cls.class_id
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-gray-500 dark:text-gray-400'
                        }`} />
                      </div>
                      <p className={`text-sm font-bold ${
                        selectedClass?.class_id === cls.class_id
                          ? 'text-indigo-700 dark:text-indigo-300'
                          : 'text-gray-800 dark:text-gray-200'
                      }`}>{cls.class_name}</p>
                      <div className="flex flex-col items-center gap-0.5">
                        <span className={`text-lg font-bold ${
                          selectedClass?.class_id === cls.class_id ? 'text-indigo-600' : 'text-gray-700 dark:text-gray-300'
                        }`}>{cls.active_students}</span>
                        <span className="text-[10px] text-gray-400 dark:text-gray-500">active students</span>
                      </div>
                      {parseInt(String(cls.active_students)) === 0 && (
                        <span className="absolute top-2 right-2 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400">Empty</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── STEP 2: Select Students ── */}
          {step === 2 && selectedClass && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
              <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center gap-3">
                <button onClick={handleBack} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                  <ChevronLeft className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                </button>
                <div className="flex-1">
                  <h2 className="font-semibold text-gray-900 dark:text-white">Step 2 — Select Students</h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    Class: <strong>{selectedClass.class_name}</strong> • {selectedIds.size} of {activeStudents.length} selected
                  </p>
                </div>
                <button
                  onClick={() => setStep(3)}
                  disabled={!canGoStep3}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-40 transition-all hover:opacity-90"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {loadingStudents ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
                </div>
              ) : students.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Users className="h-10 w-10 text-gray-200 dark:text-gray-700 mb-3" />
                  <p className="text-sm text-gray-500 dark:text-gray-400">No students found in {selectedClass.class_name} for {sourceYear}</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                        <th className="px-4 py-3 w-10">
                          <button onClick={toggleAll} className="flex items-center justify-center">
                            {allActiveChecked
                              ? <CheckSquare className="h-4 w-4 text-indigo-600" />
                              : someChecked
                                ? <div className="h-4 w-4 rounded border-2 border-indigo-500 bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center">
                                    <div className="h-1.5 w-1.5 rounded-sm bg-indigo-500" />
                                  </div>
                                : <Square className="h-4 w-4 text-gray-400" />
                            }
                          </button>
                        </th>
                        {['Student', 'Enrollment No', 'Section', 'Status'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                      {/* Active students first */}
                      {activeStudents.map(s => (
                        <tr
                          key={s.id}
                          onClick={() => toggleOne(s.id)}
                          className={`cursor-pointer transition-colors ${
                            selectedIds.has(s.id)
                              ? 'bg-indigo-50 dark:bg-indigo-900/10 hover:bg-indigo-100 dark:hover:bg-indigo-900/20'
                              : 'hover:bg-gray-50 dark:hover:bg-gray-800/40'
                          }`}
                        >
                          <td className="px-4 py-3 w-10">
                            {selectedIds.has(s.id)
                              ? <CheckSquare className="h-4 w-4 text-indigo-600" />
                              : <Square className="h-4 w-4 text-gray-300 dark:text-gray-600" />
                            }
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <Avatar photo={s.photo} first={s.first_name} last={s.last_name} />
                              <span className="font-medium text-gray-900 dark:text-white">{s.first_name} {s.last_name}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{s.enrollment_no}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{s.section_name || '—'}</td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400">Active</span>
                          </td>
                        </tr>
                      ))}

                      {/* Detained students (non-selectable, grayed) */}
                      {detainedInClass.length > 0 && (
                        <>
                          <tr>
                            <td colSpan={5} className="px-4 py-2 bg-amber-50 dark:bg-amber-900/10 border-y border-amber-100 dark:border-amber-800">
                              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                                <Info className="h-3.5 w-3.5" /> {detainedInClass.length} detained student(s) — not eligible for promotion
                              </p>
                            </td>
                          </tr>
                          {detainedInClass.map(s => (
                            <tr key={s.id} className="opacity-50 cursor-not-allowed">
                              <td className="px-4 py-3 w-10">
                                <Square className="h-4 w-4 text-gray-300 dark:text-gray-600" />
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <Avatar photo={s.photo} first={s.first_name} last={s.last_name} />
                                  <span className="font-medium text-gray-700 dark:text-gray-400">{s.first_name} {s.last_name}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-gray-500 dark:text-gray-500">{s.enrollment_no}</td>
                              <td className="px-4 py-3 text-gray-500 dark:text-gray-500">{s.section_name || '—'}</td>
                              <td className="px-4 py-3">
                                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400">Detained</span>
                              </td>
                            </tr>
                          ))}
                        </>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Bottom action bar */}
              {selectedIds.size > 0 && (
                <div className="px-6 py-3 border-t border-gray-100 dark:border-gray-800 bg-indigo-50 dark:bg-indigo-900/10 flex items-center justify-between">
                  <p className="text-sm font-medium text-indigo-700 dark:text-indigo-300">
                    {selectedIds.size} student{selectedIds.size > 1 ? 's' : ''} selected
                  </p>
                  <button
                    onClick={() => setStep(3)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90"
                    style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                  >
                    Continue <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── STEP 3: Destination ── */}
          {step === 3 && selectedClass && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
              <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center gap-3">
                <button onClick={handleBack} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                  <ChevronLeft className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                </button>
                <div>
                  <h2 className="font-semibold text-gray-900 dark:text-white">Step 3 — Set Destination</h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Choose where {selectedIds.size} student{selectedIds.size > 1 ? 's' : ''} will be promoted to</p>
                </div>
              </div>

              <div className="p-6 space-y-5 max-w-lg">
                {/* Promote to class */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    Promote to Class <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={toClassId}
                    onChange={e => setToClassId(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">Select destination class...</option>
                    {classes
                      .filter(c => c.class_id !== selectedClass.class_id)
                      .map(c => (
                        <option key={c.class_id} value={c.class_id}>{c.class_name}</option>
                      ))}
                  </select>
                </div>

                {/* Section (optional) */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    Assign Section <span className="text-gray-400 font-normal">(optional)</span>
                  </label>
                  <select
                    value={toSectionId}
                    onChange={e => setToSectionId(e.target.value)}
                    disabled={!toClassId || destSections.length === 0}
                    className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                  >
                    <option value="">No specific section</option>
                    {destSections.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                {/* New academic year */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    New Academic Year <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={newYear}
                    onChange={e => setNewYear(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {ACADEMIC_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>

                {/* Preview */}
                {toClassId && (
                  <div className="flex items-center gap-3 p-4 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800">
                    <div className="text-center">
                      <p className="text-xs text-gray-500 dark:text-gray-400">From</p>
                      <p className="text-sm font-bold text-gray-900 dark:text-white">{selectedClass.class_name}</p>
                      <p className="text-xs text-indigo-600 dark:text-indigo-400">{selectedIds.size} students</p>
                    </div>
                    <ArrowRight className="h-5 w-5 text-indigo-500 flex-shrink-0" />
                    <div className="text-center">
                      <p className="text-xs text-gray-500 dark:text-gray-400">To</p>
                      <p className="text-sm font-bold text-gray-900 dark:text-white">{toClass?.class_name}</p>
                      {toSectionId && destSections.find(s => s.id === parseInt(toSectionId)) && (
                        <p className="text-xs text-indigo-600 dark:text-indigo-400">
                          Section {destSections.find(s => s.id === parseInt(toSectionId))?.name}
                        </p>
                      )}
                    </div>
                    <div className="ml-auto text-center">
                      <p className="text-xs text-gray-500 dark:text-gray-400">Year</p>
                      <p className="text-sm font-bold text-indigo-700 dark:text-indigo-300">{newYear}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-gray-100 dark:border-gray-800 flex justify-end">
                <button
                  onClick={() => setStep(4)}
                  disabled={!canGoStep4}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40 transition-all hover:opacity-90"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  Review & Confirm <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* ── STEP 4: Confirm ── */}
          {step === 4 && selectedClass && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
              <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center gap-3">
                <button onClick={handleBack} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                  <ChevronLeft className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                </button>
                <div>
                  <h2 className="font-semibold text-gray-900 dark:text-white">Step 4 — Confirm Action</h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Review and choose action for selected students</p>
                </div>
              </div>

              <div className="p-6 space-y-6 max-w-lg">
                {/* Summary card */}
                <div className="rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                  <div className="px-4 py-3 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Promotion Summary</p>
                  </div>
                  <div className="divide-y divide-gray-100 dark:divide-gray-800">
                    {[
                      { label: 'From Class',        value: selectedClass.class_name },
                      { label: 'Students Selected', value: `${selectedIds.size} student${selectedIds.size > 1 ? 's' : ''}` },
                      { label: 'To Class',          value: toClass?.class_name || '—' },
                      { label: 'Section',           value: destSections.find(s => s.id === parseInt(toSectionId))?.name || 'Not assigned' },
                      { label: 'Current Year',      value: sourceYear },
                      { label: 'New Academic Year', value: newYear },
                    ].map(({ label, value }) => (
                      <div key={label} className="flex items-center justify-between px-4 py-3">
                        <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
                        <span className="text-sm font-semibold text-gray-900 dark:text-white">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action buttons */}
                <div className="space-y-3">
                  <button
                    onClick={() => { setConfirmAction('promote'); setShowConfirm(true); }}
                    disabled={executing}
                    className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-green-500 to-emerald-600 hover:opacity-90 disabled:opacity-50 transition-all active:scale-95"
                  >
                    {executing && confirmAction === 'promote'
                      ? <Loader2 className="h-4 w-4 animate-spin" />
                      : <TrendingUp className="h-4 w-4" />
                    }
                    Promote Selected Students
                  </button>
                  <button
                    onClick={() => { setConfirmAction('detain'); setShowConfirm(true); }}
                    disabled={executing}
                    className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-red-500 to-rose-600 hover:opacity-90 disabled:opacity-50 transition-all active:scale-95"
                  >
                    {executing && confirmAction === 'detain'
                      ? <Loader2 className="h-4 w-4 animate-spin" />
                      : <UserX className="h-4 w-4" />
                    }
                    Detain Selected Students
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 5: Result ── */}
          {step === 5 && result && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm p-10 flex flex-col items-center text-center">
              <div className={`h-16 w-16 rounded-full flex items-center justify-center mb-4 ${
                result.action === 'promoted'
                  ? 'bg-green-100 dark:bg-green-900/30'
                  : 'bg-amber-100 dark:bg-amber-900/30'
              }`}>
                {result.action === 'promoted'
                  ? <TrendingUp className="h-8 w-8 text-green-600 dark:text-green-400" />
                  : <UserX className="h-8 w-8 text-amber-600 dark:text-amber-400" />
                }
              </div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                {result.count} student{result.count > 1 ? 's' : ''} {result.action} successfully!
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-8">
                {result.action === 'promoted'
                  ? `Students from ${selectedClass?.class_name} have been promoted to ${toClass?.class_name} for ${newYear}.`
                  : `Students have been marked as detained for ${sourceYear}.`
                }
              </p>
              <button
                onClick={() => {
                  setStep(1);
                  setSelectedClass(null);
                  setStudents([]);
                  setSelectedIds(new Set());
                  setToClassId('');
                  setToSectionId('');
                  setResult(null);
                }}
                className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90"
                style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
              >
                <RotateCcw className="h-4 w-4" /> Promote Another Class
              </button>
            </div>
          )}
        </>
      )}

      {/* ── DETAINED TAB ────────────────────────────────────────────────────────── */}
      {activeTab === 'detained' && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
          <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1">
              <h2 className="font-semibold text-gray-900 dark:text-white">Detained Students</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Students marked as detained — reactivate or promote individually</p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={detainedYear}
                onChange={e => setDetainedYear(e.target.value)}
                className="px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {ACADEMIC_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
              {detainedSelectedIds.size > 0 && (
                <button
                  onClick={handleReactivate}
                  disabled={reactivating}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-green-500 to-emerald-600 hover:opacity-90 disabled:opacity-50 transition-all"
                >
                  {reactivating ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCheck className="h-4 w-4" />}
                  Reactivate ({detainedSelectedIds.size})
                </button>
              )}
            </div>
          </div>

          {loadingDetained ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
            </div>
          ) : detainedStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <UserCheck className="h-10 w-10 text-gray-200 dark:text-gray-700 mb-3" />
              <p className="text-sm text-gray-500 dark:text-gray-400">No detained students for {detainedYear}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                    <th className="px-4 py-3 w-10">
                      <button
                        onClick={() => {
                          if (detainedSelectedIds.size === detainedStudents.length) {
                            setDetainedSelectedIds(new Set());
                          } else {
                            setDetainedSelectedIds(new Set(detainedStudents.map(s => s.id)));
                          }
                        }}
                      >
                        {detainedSelectedIds.size === detainedStudents.length && detainedStudents.length > 0
                          ? <CheckSquare className="h-4 w-4 text-indigo-600" />
                          : <Square className="h-4 w-4 text-gray-400" />
                        }
                      </button>
                    </th>
                    {['Student', 'Enrollment No', 'Class', 'Section', 'Academic Year'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {detainedStudents.map(s => (
                    <tr
                      key={s.id}
                      onClick={() => {
                        setDetainedSelectedIds(prev => {
                          const next = new Set(prev);
                          next.has(s.id) ? next.delete(s.id) : next.add(s.id);
                          return next;
                        });
                      }}
                      className={`cursor-pointer transition-colors ${
                        detainedSelectedIds.has(s.id)
                          ? 'bg-indigo-50 dark:bg-indigo-900/10 hover:bg-indigo-100 dark:hover:bg-indigo-900/20'
                          : 'hover:bg-gray-50 dark:hover:bg-gray-800/40'
                      }`}
                    >
                      <td className="px-4 py-3 w-10">
                        {detainedSelectedIds.has(s.id)
                          ? <CheckSquare className="h-4 w-4 text-indigo-600" />
                          : <Square className="h-4 w-4 text-gray-300 dark:text-gray-600" />
                        }
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar photo={s.photo} first={s.first_name} last={s.last_name} />
                          <span className="font-medium text-gray-900 dark:text-white">{s.first_name} {s.last_name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{s.enrollment_no}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{s.class_name}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{s.section_name || '—'}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{s.academic_year}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Confirmation Dialog ──────────────────────────────────────────────────── */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <div className={`h-14 w-14 rounded-2xl flex items-center justify-center mx-auto mb-4 ${
              confirmAction === 'promote'
                ? 'bg-green-100 dark:bg-green-900/30'
                : 'bg-red-100 dark:bg-red-900/30'
            }`}>
              {confirmAction === 'promote'
                ? <TrendingUp className="h-7 w-7 text-green-600 dark:text-green-400" />
                : <UserX className="h-7 w-7 text-red-600 dark:text-red-400" />
              }
            </div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white text-center mb-2">
              {confirmAction === 'promote' ? 'Confirm Promotion' : 'Confirm Detention'}
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center mb-6">
              {confirmAction === 'promote'
                ? `${selectedIds.size} student${selectedIds.size > 1 ? 's' : ''} will be promoted from ${selectedClass?.class_name} to ${toClass?.class_name} for ${newYear}. This cannot be undone.`
                : `${selectedIds.size} student${selectedIds.size > 1 ? 's' : ''} will be marked as detained. This cannot be undone.`
              }
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirm(false)}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleExecute}
                className={`flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 flex items-center justify-center gap-2 ${
                  confirmAction === 'promote'
                    ? 'bg-gradient-to-r from-green-500 to-emerald-600'
                    : 'bg-gradient-to-r from-red-500 to-rose-600'
                }`}
              >
                {executing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {confirmAction === 'promote' ? 'Yes, Promote' : 'Yes, Detain'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Progress overlay during execution */}
      {executing && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl p-8 flex flex-col items-center gap-4 max-w-xs w-full mx-4">
            <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
            <div className="text-center">
              <p className="font-semibold text-gray-900 dark:text-white">
                {confirmAction === 'promote' ? 'Promoting students...' : 'Processing...'}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Processing {selectedIds.size} student{selectedIds.size > 1 ? 's' : ''}. Please wait.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

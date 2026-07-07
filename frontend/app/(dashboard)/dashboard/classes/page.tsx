'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import {
  Plus, Pencil, Trash2, ChevronDown, ChevronRight,
  Users, BookOpen, X, Loader2, AlertCircle,
  GraduationCap, User, Zap, CheckCircle2
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface Class {
  id: number;
  name: string;
  display_order: number;
  is_active: boolean;
  school_name: string;
  section_count: number;
}

interface Section {
  id: number;
  name: string;
  class_id: number;
  class_name: string;
  class_teacher_id: number;
  class_teacher_name: string;
  max_students: number;
  student_count: number;
  is_active: boolean;
}

/* ─── Quick Setup data ───────────────────────────────────────────────────── */
const QS_CLASSES = [
  { name: 'PG',           display_order: 1  },
  { name: 'Nursery',      display_order: 2  },
  { name: 'KG',           display_order: 3  },
  { name: 'Prep',         display_order: 4  },
  { name: 'I',            display_order: 5  },
  { name: 'II',           display_order: 6  },
  { name: 'III',          display_order: 7  },
  { name: 'IV',           display_order: 8  },
  { name: 'V',            display_order: 9  },
  { name: 'VI',           display_order: 10 },
  { name: 'VII',          display_order: 11 },
  { name: 'VIII',         display_order: 12 },
  { name: 'IX',           display_order: 13 },
  { name: 'X',            display_order: 14 },
  { name: 'XI - Science', display_order: 15 },
  { name: 'XI - Commerce',display_order: 16 },
  { name: 'XI - Arts',    display_order: 17 },
  { name: 'XII - Science',display_order: 18 },
  { name: 'XII - Commerce',display_order: 19},
  { name: 'XII - Arts',   display_order: 20 },
];

const QS_MAIN = ['A', 'B', 'C', 'D', 'E'];
const QS_SUB  = [
  'A1','A2','A3','A4','A5','A6',
  'B1','B2','B3','B4','B5','B6',
  'C1','C2','C3','C4','C5','C6',
  'D1','D2','D3','D4','D5','D6',
  'E1','E2','E3','E4','E5','E6',
];

export default function ClassesPage() {
  const [classes, setClasses] = useState<Class[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [schools, setSchools] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedClasses, setExpandedClasses] = useState<number[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);

  // Modals
  const [showClassModal, setShowClassModal] = useState(false);
  const [showSectionModal, setShowSectionModal] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [classForm, setClassForm] = useState({
    name: '',
    display_order: '',
    school_id: ''
  });

  const [sectionForm, setSectionForm] = useState({
    name: '',
    class_id: '',
    class_teacher_id: '',
    max_students: '40',
    school_id: ''
  });

  // Quick Setup state
  const [showQS, setShowQS] = useState(false);
  const [qsMode, setQsMode] = useState<'main' | 'sub' | 'all'>('main');
  const [qsSchoolId, setQsSchoolId] = useState('');
  const [qsRunning, setQsRunning] = useState(false);
  const [qsDone, setQsDone] = useState(false);
  const [qsProgress, setQsProgress] = useState({ step: 0, total: QS_CLASSES.length, label: '' });

  useEffect(() => {
    const u = getUser();
    setCurrentUser(u);
    fetchAll(u);
  }, []);

  const fetchAll = async (u?: any) => {
    try {
      const user = u || currentUser;
      const [classRes, teacherRes] = await Promise.all([
        api.get('/classes'),
        api.get('/users')
      ]);
      setClasses(classRes.data.classes);
      // Only teachers
      setTeachers(teacherRes.data.users.filter((u: any) => u.role_name === 'Teacher'));

      if (user?.role === 'Super Admin') {
        const schoolRes = await api.get('/schools');
        setSchools(schoolRes.data.schools);
      }
    } catch {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const fetchSections = async (classId: number) => {
    try {
      const res = await api.get('/classes/sections', { params: { class_id: classId } });
      setSections(prev => {
        const filtered = prev.filter(s => s.class_id !== classId);
        return [...filtered, ...res.data.sections];
      });
    } catch {
      toast.error('Failed to fetch sections');
    }
  };

  const toggleClass = async (classId: number) => {
    if (expandedClasses.includes(classId)) {
      setExpandedClasses(prev => prev.filter(id => id !== classId));
    } else {
      setExpandedClasses(prev => [...prev, classId]);
      await fetchSections(classId);
    }
  };

  const openCreateClass = () => {
    setEditingClass(null);
    setClassForm({ name: '', display_order: '', school_id: '' });
    setShowClassModal(true);
  };

  const openEditClass = (cls: Class) => {
    setEditingClass(cls);
    setClassForm({
      name: cls.name,
      display_order: cls.display_order.toString(),
      school_id: ''
    });
    setShowClassModal(true);
  };

  const openCreateSection = (classId: number) => {
    setEditingSection(null);
    setSectionForm({
      name: '',
      class_id: classId.toString(),
      class_teacher_id: '',
      max_students: '40',
      school_id: ''
    });
    setShowSectionModal(true);
  };

  const openEditSection = (section: Section) => {
    setEditingSection(section);
    setSectionForm({
      name: section.name,
      class_id: section.class_id.toString(),
      class_teacher_id: section.class_teacher_id?.toString() || '',
      max_students: section.max_students.toString(),
      school_id: ''
    });
    setShowSectionModal(true);
  };

  const handleClassSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingClass) {
        await api.put(`/classes/${editingClass.id}`, {
          name: classForm.name,
          display_order: parseInt(classForm.display_order) || 0
        });
        toast.success('Class updated successfully!');
      } else {
        await api.post('/classes', {
          name: classForm.name,
          display_order: parseInt(classForm.display_order) || 0,
          school_id: classForm.school_id || currentUser?.school_id
        });
        toast.success('Class created successfully!');
      }
      setShowClassModal(false);
      fetchAll();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save class');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSectionSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingSection) {
        await api.put(`/classes/sections/${editingSection.id}`, {
          name: sectionForm.name,
          class_teacher_id: sectionForm.class_teacher_id ? parseInt(sectionForm.class_teacher_id) : null,
          max_students: parseInt(sectionForm.max_students)
        });
        toast.success('Section updated successfully!');
      } else {
        await api.post('/classes/sections', {
          class_id: parseInt(sectionForm.class_id),
          name: sectionForm.name,
          class_teacher_id: sectionForm.class_teacher_id ? parseInt(sectionForm.class_teacher_id) : null,
          max_students: parseInt(sectionForm.max_students),
          school_id: currentUser?.school_id
        });
        toast.success('Section created successfully!');
      }
      setShowSectionModal(false);
      const classId = parseInt(sectionForm.class_id);
      await fetchSections(classId);
      fetchAll();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save section');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClass = async (cls: Class) => {
    if (!confirm(`Delete class "${cls.name}"? All sections will also be deleted.`)) return;
    try {
      await api.delete(`/classes/${cls.id}`);
      toast.success('Class deleted successfully!');
      fetchAll();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to delete class');
    }
  };

  const handleDeleteSection = async (section: Section) => {
    if (!confirm(`Delete section "${section.name}"?`)) return;
    try {
      await api.delete(`/classes/sections/${section.id}`);
      toast.success('Section deleted successfully!');
      await fetchSections(section.class_id);
      fetchAll();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to delete section');
    }
  };

  const runQuickSetup = async () => {
    const schoolId = currentUser?.role === 'Super Admin' ? qsSchoolId : currentUser?.school_id;
    if (currentUser?.role === 'Super Admin' && !schoolId) {
      toast.error('Please select a school first');
      return;
    }

    const sectionNames =
      qsMode === 'main' ? QS_MAIN :
      qsMode === 'sub'  ? QS_SUB  :
      [...QS_MAIN, ...QS_SUB];

    setQsRunning(true);
    setQsDone(false);
    setQsProgress({ step: 0, total: QS_CLASSES.length, label: 'Starting setup…' });

    // Snapshot of existing classes to avoid unnecessary POST attempts
    let snapshot: Class[] = classes;
    try {
      const r = await api.get('/classes', { params: schoolId ? { school_id: schoolId } : {} });
      snapshot = r.data.classes ?? [];
    } catch { /* use stale state */ }

    for (let i = 0; i < QS_CLASSES.length; i++) {
      const cls = QS_CLASSES[i];
      setQsProgress({ step: i + 1, total: QS_CLASSES.length, label: `Setting up ${cls.name} (${i + 1}/${QS_CLASSES.length})…` });

      // Resolve class ID — use existing or create new
      let classId: number | null =
        snapshot.find(c => c.name.toLowerCase() === cls.name.toLowerCase())?.id ?? null;

      if (!classId) {
        try {
          const r = await api.post('/classes', { name: cls.name, display_order: cls.display_order, school_id: schoolId });
          classId = r.data.class.id;
        } catch (err: any) {
          if (err.response?.data?.message?.includes('already exists')) {
            // Race condition fallback — re-fetch
            try {
              const r = await api.get('/classes', { params: { school_id: schoolId } });
              classId = (r.data.classes as Class[]).find(c => c.name.toLowerCase() === cls.name.toLowerCase())?.id ?? null;
            } catch { /* skip this class */ }
          }
        }
      }

      if (!classId) continue;

      for (const sName of sectionNames) {
        try {
          await api.post('/classes/sections', { class_id: classId, name: sName, school_id: schoolId });
        } catch { /* already exists — skip silently */ }
      }
    }

    setQsProgress({ step: QS_CLASSES.length, total: QS_CLASSES.length, label: 'Setup complete!' });
    setQsDone(true);
    setQsRunning(false);
    toast.success('Quick setup complete!');
    fetchAll();
  };

  const canCreate = can('classes', 'create');
  const canEdit   = can('classes', 'edit');
  const canDelete = can('classes', 'delete');

  const classSections = (classId: number) =>
    sections.filter(s => s.class_id === classId);

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Classes & Sections</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {classes.length} classes configured
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canCreate && (
            <>
              <button
                onClick={() => { setShowQS(true); setQsDone(false); setQsProgress({ step: 0, total: QS_CLASSES.length, label: '' }); }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-amber-800 bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:hover:bg-amber-900/50 transition-all"
              >
                <Zap className="h-4 w-4" />
                Quick Setup
              </button>
              <button
                onClick={openCreateClass}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90"
                style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
              >
                <Plus className="h-4 w-4" />
                Add Class
              </button>
            </>
          )}
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        </div>
      )}

      {/* Empty */}
      {!loading && classes.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700">
          <GraduationCap className="h-12 w-12 text-gray-300 mb-3" />
          <p className="text-gray-500 text-sm">No classes found</p>
          <button
            onClick={openCreateClass}
            className="mt-4 text-sm text-indigo-600 hover:text-indigo-800"
          >
            Add your first class
          </button>
        </div>
      )}

      {/* Classes List */}
      {!loading && classes.length > 0 && (
        <div className="space-y-3">
          {classes.map((cls) => {
            const isExpanded = expandedClasses.includes(cls.id);
            const clsSections = classSections(cls.id);

            return (
              <div
                key={cls.id}
                className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden"
              >
                {/* Class header */}
                <div className="flex items-center gap-4 px-5 py-4">
                  <button
                    onClick={() => toggleClass(cls.id)}
                    className="flex items-center gap-3 flex-1 text-left"
                  >
                    <div
                      className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: cls.is_active ? '#eef2ff' : '#f9fafb' }}
                    >
                      <BookOpen
                        className="h-5 w-5"
                        style={{ color: cls.is_active ? '#4f46e5' : '#9ca3af' }}
                      />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 dark:text-white">
                        {cls.name}
                      </h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {cls.section_count} section(s) • {cls.school_name}
                      </p>
                    </div>
                    <div className="ml-2">
                      {isExpanded
                        ? <ChevronDown className="h-4 w-4 text-gray-400" />
                        : <ChevronRight className="h-4 w-4 text-gray-400" />
                      }
                    </div>
                  </button>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    {canCreate && (
                      <button
                        onClick={() => openCreateSection(cls.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Section
                      </button>
                    )}
                    {canEdit && (
                      <button
                        onClick={() => openEditClass(cls)}
                        className="p-1.5 rounded-lg text-indigo-400 hover:bg-indigo-50 transition-colors"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        onClick={() => handleDeleteClass(cls)}
                        className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Sections */}
                {isExpanded && (
                  <div className="border-t border-gray-100 dark:border-gray-700 divide-y divide-gray-50 dark:divide-gray-700">
                    {clsSections.length === 0 ? (
                      <div className="px-5 py-4 text-center">
                        <p className="text-sm text-gray-400">No sections yet</p>
                        {canCreate && (
                          <button
                            onClick={() => openCreateSection(cls.id)}
                            className="mt-2 text-xs text-indigo-600 hover:text-indigo-800"
                          >
                            Add first section
                          </button>
                        )}
                      </div>
                    ) : (
                      clsSections.map(section => (
                        <div
                          key={section.id}
                          className="flex items-center gap-4 px-5 py-3 pl-16 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm text-gray-900 dark:text-white">
                                Section {section.name}
                              </span>
                              <span
                                className="text-xs px-2 py-0.5 rounded-full"
                                style={{
                                  background: section.is_active ? '#ecfdf5' : '#fef2f2',
                                  color: section.is_active ? '#059669' : '#dc2626'
                                }}
                              >
                                {section.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                            <div className="flex items-center gap-4 mt-1">
                              <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                                <Users className="h-3 w-3" />
                                {section.student_count}/{section.max_students} students
                              </span>
                              {section.class_teacher_name && (
                                <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                                  <User className="h-3 w-3" />
                                  {section.class_teacher_name}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {canEdit && (
                              <button
                                onClick={() => openEditSection(section)}
                                className="p-1.5 rounded-lg text-indigo-400 hover:bg-indigo-50 transition-colors"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                onClick={() => handleDeleteSection(section)}
                                className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Class Modal */}
      {showClassModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-md shadow-xl">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                {editingClass ? 'Edit Class' : 'Add New Class'}
              </h2>
              <button onClick={() => setShowClassModal(false)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleClassSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Class Name *
                </label>
                <input
                  type="text"
                  value={classForm.name}
                  onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. Class 1, Grade 5, Nursery"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Display Order
                </label>
                <input
                  type="number"
                  value={classForm.display_order}
                  onChange={(e) => setClassForm({ ...classForm, display_order: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="1, 2, 3... (lower = first)"
                />
                <p className="text-xs text-gray-400 mt-1">Lower number shows first in list</p>
              </div>

              {currentUser?.role === 'Super Admin' && !editingClass && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    School *
                  </label>
                  <select
                    value={classForm.school_id}
                    onChange={(e) => setClassForm({ ...classForm, school_id: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  >
                    <option value="">Select school</option>
                    {schools.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowClassModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-700 border border-gray-200 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  {submitting ? 'Saving...' : editingClass ? 'Update Class' : 'Create Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Setup Modal */}
      {showQS && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.45)' }}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg shadow-xl">

            {/* Header */}
            <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center flex-shrink-0">
                  <Zap className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-white">Quick Setup — Default Classes & Sections</h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Creates 20 classes with sections in one go</p>
                </div>
              </div>
              {!qsRunning && (
                <button onClick={() => setShowQS(false)} className="ml-4 flex-shrink-0">
                  <X className="h-5 w-5 text-gray-400" />
                </button>
              )}
            </div>

            <div className="p-6 space-y-5">

              {/* Done state */}
              {qsDone ? (
                <div className="flex flex-col items-center py-6 gap-3">
                  <CheckCircle2 className="h-12 w-12 text-green-500" />
                  <p className="text-base font-semibold text-gray-900 dark:text-white">Setup Complete!</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                    All 20 classes and their sections have been created. You can edit or delete them from the list.
                  </p>
                  <button
                    onClick={() => setShowQS(false)}
                    className="mt-2 px-6 py-2.5 rounded-xl text-sm font-medium text-white hover:opacity-90"
                    style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                  >
                    Close
                  </button>
                </div>
              ) : qsRunning ? (
                /* Running state */
                <div className="space-y-4">
                  <p className="text-sm text-gray-600 dark:text-gray-300 text-center">{qsProgress.label}</p>
                  <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-3 overflow-hidden">
                    <div
                      className="h-3 rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.round((qsProgress.step / qsProgress.total) * 100)}%`,
                        background: 'linear-gradient(90deg, #f59e0b, #d97706)',
                      }}
                    />
                  </div>
                  <p className="text-xs text-center text-gray-400">
                    {qsProgress.step} / {qsProgress.total} classes
                  </p>
                  <p className="text-xs text-center text-amber-600 dark:text-amber-400">
                    Please wait — do not close this window
                  </p>
                </div>
              ) : (
                /* Config state */
                <>
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800 p-4 text-sm text-amber-800 dark:text-amber-300">
                    This will create <strong>20 classes</strong> (PG → XII Arts) with sections for your school.
                    Classes or sections that already exist will be skipped automatically.
                  </div>

                  {/* Section mode */}
                  <div>
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Sections to create:</p>
                    <div className="space-y-2.5">
                      {([
                        ['main', 'Main sections only (A, B, C, D, E)', '5 sections per class'],
                        ['sub',  'Sub-sections only (A1–A6, B1–B6…)',   '30 sections per class'],
                        ['all',  'All — main + sub-sections',            '35 sections per class'],
                      ] as const).map(([val, label, hint]) => (
                        <label
                          key={val}
                          className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                            qsMode === val
                              ? 'border-amber-400 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-600'
                              : 'border-gray-200 dark:border-gray-700 hover:border-amber-300 dark:hover:border-amber-700'
                          }`}
                        >
                          <input
                            type="radio"
                            name="qsMode"
                            value={val}
                            checked={qsMode === val}
                            onChange={() => setQsMode(val)}
                            className="mt-0.5 accent-amber-500"
                          />
                          <div>
                            <p className="text-sm font-medium text-gray-900 dark:text-white">{label}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">{hint}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* School selector — Super Admin only */}
                  {currentUser?.role === 'Super Admin' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        School *
                      </label>
                      <select
                        value={qsSchoolId}
                        onChange={e => setQsSchoolId(e.target.value)}
                        className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        required
                      >
                        <option value="">Select school</option>
                        {schools.map(s => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowQS(false)}
                      className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={runQuickSetup}
                      className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white hover:opacity-90 transition-all flex items-center justify-center gap-2"
                      style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)' }}
                    >
                      <Zap className="h-4 w-4" />
                      Start Setup
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Section Modal */}
      {showSectionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-md shadow-xl">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                {editingSection ? 'Edit Section' : 'Add New Section'}
              </h2>
              <button onClick={() => setShowSectionModal(false)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSectionSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Section Name *
                </label>
                <input
                  type="text"
                  value={sectionForm.name}
                  onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. A, B, C"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Class Teacher
                </label>
                <select
                  value={sectionForm.class_teacher_id}
                  onChange={(e) => setSectionForm({ ...sectionForm, class_teacher_id: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select teacher (optional)</option>
                  {teachers.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Max Students
                </label>
                <input
                  type="number"
                  value={sectionForm.max_students}
                  onChange={(e) => setSectionForm({ ...sectionForm, max_students: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="40"
                  min="1"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSectionModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-700 border border-gray-200 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  {submitting ? 'Saving...' : editingSection ? 'Update Section' : 'Create Section'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
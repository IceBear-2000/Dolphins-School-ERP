'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import {
  Upload, Save, School, Hash,
  MapPin, Loader2, Plus, X,
  Pencil, ArrowLeft, Building2, Eye,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

const INPUT = 'w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder-gray-400 dark:placeholder-gray-500';

export default function SchoolSettingsPage() {
  const [loading, setLoading]         = useState(true);
  const [saving, setSaving]           = useState(false);
  const [schools, setSchools]         = useState<any[]>([]);
  const [selectedSchool, setSelectedSchool] = useState<any>(null);
  const [editMode, setEditMode]       = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [activeTab, setActiveTab]     = useState('general');

  const canEdit = can('school_settings', 'edit');

  const emptyForm = {
    name: '', address: '', city: '', state: '',
    contact_number: '', email: '', principal_name: '',
    affiliation_board: '', affiliation_number: '', academic_year: '',
    logo_white_url: '', logo_black_url: '',
    enrollment_prefix: '', enrollment_start: '',
    enrollment_year_format: 'none', enrollment_suffix_custom: '',
    address_points: [] as string[],
    school_type: '', establishment_year: '', website: '', fax: '',
    medium_of_instruction: '', classes_offered: '',
  };
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    const u = getUser();
    setCurrentUser(u);
    fetchSchools(u);
  }, []);

  const fetchSchools = async (u: any) => {
    try {
      if (u?.role === 'Super Admin') {
        const res = await api.get('/schools');
        setSchools(res.data.schools);
        if (res.data.schools.length > 0) loadSchool(res.data.schools[0]);
      } else {
        // Branch Admin — fetch only their own school
        const res = await api.get(`/schools/${u.school_id}`);
        loadSchool(res.data.school);
      }
    } catch {
      toast.error('Failed to fetch school settings');
    } finally {
      setLoading(false);
    }
  };

  const loadSchool = (school: any) => {
    setSelectedSchool(school);
    setForm({
      name: school.name || '',
      address: school.address || '',
      city: school.city || '',
      state: school.state || '',
      contact_number: school.contact_number || '',
      email: school.email || '',
      principal_name: school.principal_name || '',
      affiliation_board: school.affiliation_board || '',
      affiliation_number: school.affiliation_number || '',
      academic_year: school.academic_year || '',
      logo_white_url: school.logo_white_url || '',
      logo_black_url: school.logo_black_url || '',
      enrollment_prefix: school.enrollment_prefix || '',
      enrollment_start: school.enrollment_start || '10001',
      enrollment_year_format: school.enrollment_year_format || 'none',
      enrollment_suffix_custom: school.enrollment_suffix_custom || '',
      address_points: Array.isArray(school.address_points)
        ? school.address_points
        : (typeof school.address_points === 'string'
            ? (() => { try { return JSON.parse(school.address_points); } catch { return []; } })()
            : []),
      school_type: school.school_type || '',
      establishment_year: school.establishment_year || '',
      website: school.website || '',
      fax: school.fax || '',
      medium_of_instruction: school.medium_of_instruction || '',
      classes_offered: school.classes_offered?.join(', ') || '',
    });
  };

  const handleEdit = (school: any) => {
    loadSchool(school);
    setActiveTab('general');
    setEditMode(true);
  };

  const handleBack = () => {
    setEditMode(false);
    setSelectedSchool(null);
  };

  const handleLogoUpload = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setForm(prev => ({ ...prev, [field]: reader.result as string }));
    reader.readAsDataURL(file);
  };

  const addAddressPoint    = () => setForm(prev => ({ ...prev, address_points: [...prev.address_points, ''] }));
  const updateAddressPoint = (i: number, v: string) => { const a = [...form.address_points]; a[i] = v; setForm(prev => ({ ...prev, address_points: a })); };
  const removeAddressPoint = (i: number) => setForm(prev => ({ ...prev, address_points: prev.address_points.filter((_, idx) => idx !== i) }));

  const getEnrollmentPreview = () => {
    const num    = form.enrollment_start || '10001';
    const suffix = form.enrollment_year_format === 'last2'   ? new Date().getFullYear().toString().slice(-2)
                 : form.enrollment_year_format === 'full'    ? new Date().getFullYear().toString()
                 : form.enrollment_year_format === 'custom'  ? (form.enrollment_suffix_custom || 'XXX')
                 : '';
    const parts: string[] = [];
    if (form.enrollment_prefix) parts.push(form.enrollment_prefix);
    parts.push(num);
    if (suffix) parts.push(suffix);
    return parts.join('/');
  };

  const handleSave = async () => {
    if (!selectedSchool) return;
    setSaving(true);
    try {
      const res = await api.put(`/schools/${selectedSchool.id}`, {
        ...form,
        classes_offered: form.classes_offered.split(',').map((c: string) => c.trim()).filter(Boolean),
      });
      toast.success('School settings saved successfully!');
      // Update local schools list so card reflects new name/city
      if (currentUser?.role === 'Super Admin') {
        setSchools(prev => prev.map(s => s.id === selectedSchool.id ? { ...s, ...res.data.school } : s));
        setEditMode(false);
        setSelectedSchool(null);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: 'general',    label: 'General',      icon: School  },
    { id: 'logo',       label: 'Logo',         icon: Upload  },
    { id: 'enrollment', label: 'Enrollment',   icon: Hash    },
    { id: 'address',    label: 'Address & Info', icon: MapPin },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  /* ─── SCHOOL CARDS VIEW (Super Admin, not editing) ─── */
  if (!editMode && currentUser?.role === 'Super Admin') {
    return (
      <div className="space-y-6">
        <Toaster position="top-right" />
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">School Settings</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Select a school to configure its settings</p>
        </div>

        {schools.length === 0 ? (
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 flex flex-col items-center justify-center py-20">
            <Building2 className="h-10 w-10 text-gray-300 mb-3" />
            <p className="text-gray-500 dark:text-gray-400 text-sm">No schools found</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {schools.map((school) => (
              <div
                key={school.id}
                className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 flex flex-col gap-3 hover:shadow-md transition-shadow"
              >
                {/* School icon + name */}
                <div className="flex items-start gap-3">
                  <div
                    className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                  >
                    <School className="h-5 w-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 dark:text-white text-sm leading-snug">{school.name}</p>
                    {school.city && (
                      <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {school.city}{school.state ? `, ${school.state}` : ''}
                      </p>
                    )}
                  </div>
                </div>

                {/* Status badge */}
                <span
                  className={`self-start text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${
                    school.status === 'inactive'
                      ? 'bg-red-100 text-red-600'
                      : 'bg-green-100 text-green-700'
                  }`}
                >
                  {school.status === 'inactive' ? 'Inactive' : 'Active'}
                </span>

                {/* Edit button */}
                <button
                  onClick={() => handleEdit(school)}
                  className="flex items-center justify-center gap-2 w-full py-2 rounded-xl text-sm font-medium text-indigo-600 border border-indigo-200 hover:bg-indigo-50 transition-colors mt-auto"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Settings
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  /* ─── EDIT FORM VIEW ─── */
  return (
    <div className="space-y-6">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {currentUser?.role === 'Super Admin' && (
            <button
              onClick={handleBack}
              className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-800 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          )}
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              {selectedSchool?.name || 'School Settings'}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Configure school details</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {!canEdit && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 rounded-lg text-[10px] font-black border border-amber-100 dark:border-amber-800 uppercase tracking-widest">
              <Eye className="h-3.5 w-3.5" /> View Only
            </div>
          )}
          {canEdit && (
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90 disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        <div className="flex border-b border-gray-100 dark:border-gray-800 overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'text-indigo-600 border-b-2 border-indigo-500'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
              }`}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6">

          {/* GENERAL TAB */}
          {activeTab === 'general' && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">School Name *</label>
                  <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={INPUT} readOnly={!canEdit} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Principal Name</label>
                  <input type="text" value={form.principal_name} onChange={(e) => setForm({ ...form, principal_name: e.target.value })} className={INPUT} readOnly={!canEdit} />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Contact Number</label>
                  <input type="text" value={form.contact_number} onChange={(e) => setForm({ ...form, contact_number: e.target.value })} className={INPUT} readOnly={!canEdit} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={INPUT} readOnly={!canEdit} />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Website</label>
                  <input type="text" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className={INPUT} placeholder="www.myschool.com" readOnly={!canEdit} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Fax</label>
                  <input type="text" value={form.fax} onChange={(e) => setForm({ ...form, fax: e.target.value })} className={INPUT} readOnly={!canEdit} />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Affiliation Board</label>
                  <input type="text" value={form.affiliation_board} onChange={(e) => setForm({ ...form, affiliation_board: e.target.value })} className={INPUT} readOnly={!canEdit} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Affiliation Number</label>
                  <input type="text" value={form.affiliation_number} onChange={(e) => setForm({ ...form, affiliation_number: e.target.value })} className={INPUT} placeholder="CBSE/AFF/12345" readOnly={!canEdit} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Academic Year</label>
                  <input type="text" value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })} className={INPUT} placeholder="2026-27" readOnly={!canEdit} />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">School Type</label>
                  <select value={form.school_type} onChange={(e) => setForm({ ...form, school_type: e.target.value })} className={INPUT} disabled={!canEdit}>
                    <option value="">Select type</option>
                    <option>Co-Ed</option><option>Boys</option><option>Girls</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Establishment Year</label>
                  <input type="text" value={form.establishment_year} onChange={(e) => setForm({ ...form, establishment_year: e.target.value })} className={INPUT} placeholder="1995" readOnly={!canEdit} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Medium of Instruction</label>
                  <select value={form.medium_of_instruction} onChange={(e) => setForm({ ...form, medium_of_instruction: e.target.value })} className={INPUT} disabled={!canEdit}>
                    <option value="">Select medium</option>
                    <option>English</option><option>Hindi</option>
                    <option>English + Hindi</option><option>Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Classes Offered</label>
                <input type="text" value={form.classes_offered} onChange={(e) => setForm({ ...form, classes_offered: e.target.value })} className={INPUT} placeholder="Nursery, LKG, UKG, 1, 2 … 12" readOnly={!canEdit} />
                <p className="text-xs text-gray-400 mt-1">Comma separated</p>
              </div>
            </div>
          )}

          {/* LOGO TAB */}
          {activeTab === 'logo' && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                    White Logo <span className="text-xs text-gray-400">(for dark backgrounds)</span>
                  </label>
                  <div
                    className={`border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-2xl p-6 flex flex-col items-center justify-center ${canEdit ? 'cursor-pointer hover:border-indigo-300' : 'cursor-default'} transition-colors`}
                    style={{ background: '#1e1b4b', minHeight: '160px' }}
                    onClick={() => canEdit && document.getElementById('white-logo')?.click()}
                  >
                    {form.logo_white_url
                      ? <img src={form.logo_white_url} alt="White logo" className="max-h-24 object-contain" />
                      : <><Upload className="h-8 w-8 text-white/40 mb-2" /><p className="text-white/60 text-sm">{canEdit ? 'Click to upload white logo' : 'No logo uploaded'}</p><p className="text-white/40 text-xs mt-1">PNG with transparent background</p></>
                    }
                  </div>
                  <input id="white-logo" type="file" accept="image/*" className="hidden" onChange={handleLogoUpload('logo_white_url')} disabled={!canEdit} />
                  {canEdit && form.logo_white_url && <button onClick={() => setForm({ ...form, logo_white_url: '' })} className="mt-2 text-xs text-red-400 hover:text-red-600">Remove logo</button>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                    Black Logo <span className="text-xs text-gray-400">(for light backgrounds)</span>
                  </label>
                  <div
                    className={`border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-2xl p-6 flex flex-col items-center justify-center ${canEdit ? 'cursor-pointer hover:border-indigo-300' : 'cursor-default'} transition-colors`}
                    style={{ background: '#f9fafb', minHeight: '160px' }}
                    onClick={() => canEdit && document.getElementById('black-logo')?.click()}
                  >
                    {form.logo_black_url
                      ? <img src={form.logo_black_url} alt="Black logo" className="max-h-24 object-contain" />
                      : <><Upload className="h-8 w-8 text-gray-300 mb-2" /><p className="text-gray-400 text-sm">{canEdit ? 'Click to upload black logo' : 'No logo uploaded'}</p><p className="text-gray-300 text-xs mt-1">PNG with transparent background</p></>
                    }
                  </div>
                  <input id="black-logo" type="file" accept="image/*" className="hidden" onChange={handleLogoUpload('logo_black_url')} disabled={!canEdit} />
                  {canEdit && form.logo_black_url && <button onClick={() => setForm({ ...form, logo_black_url: '' })} className="mt-2 text-xs text-red-400 hover:text-red-600">Remove logo</button>}
                </div>
              </div>
              <div className="bg-blue-50 rounded-xl p-4 text-sm text-blue-700">
                These logos will be used in fee receipts, report cards, certificates, and other documents.
              </div>
            </div>
          )}

          {/* ENROLLMENT TAB */}
          {activeTab === 'enrollment' && (
            <div className="space-y-6">
              <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Preview:</p>
                <p className="text-2xl font-bold" style={{ color: '#4f46e5' }}>{getEnrollmentPreview()}</p>
                <p className="text-xs text-gray-400 mt-1">Next student will get this enrollment number</p>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Prefix <span className="text-gray-400 font-normal">(optional)</span></label>
                  <input type="text" value={form.enrollment_prefix} onChange={(e) => setForm({ ...form, enrollment_prefix: e.target.value })} className={INPUT} placeholder="e.g. DHS" maxLength={10} readOnly={!canEdit} />
                  <p className="text-xs text-gray-400 mt-1">Leave empty to skip prefix</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Starting Number <span className="text-red-400">*</span></label>
                  <input type="number" value={form.enrollment_start} onChange={(e) => setForm({ ...form, enrollment_start: e.target.value })} className={INPUT} placeholder="10001" min={1} readOnly={!canEdit} />
                  <p className="text-xs text-gray-400 mt-1">Next student gets this number</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Suffix <span className="text-gray-400 font-normal">(optional)</span></label>
                  <select value={form.enrollment_year_format} onChange={(e) => setForm({ ...form, enrollment_year_format: e.target.value })} className={INPUT} disabled={!canEdit}>
                    <option value="none">None</option>
                    <option value="last2">Last 2 digits (e.g. {new Date().getFullYear().toString().slice(-2)})</option>
                    <option value="full">Full year (e.g. {new Date().getFullYear()})</option>
                    <option value="custom">Custom text</option>
                  </select>
                  <p className="text-xs text-gray-400 mt-1">Appended after number</p>
                </div>
              </div>
              {form.enrollment_year_format === 'custom' && (
                <div className="sm:w-1/3">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Custom Suffix Text</label>
                  <input type="text" value={form.enrollment_suffix_custom} onChange={(e) => setForm({ ...form, enrollment_suffix_custom: e.target.value })} className={INPUT} placeholder="e.g. ABC" maxLength={20} readOnly={!canEdit} />
                </div>
              )}
              <div className="bg-indigo-50 rounded-xl p-4">
                <p className="text-sm font-medium text-indigo-700 mb-2">Format examples:</p>
                <div className="space-y-1 text-sm text-indigo-600">
                  <p>Only number: <strong>10001</strong></p>
                  <p>Prefix + number: <strong>DHS/10001</strong></p>
                  <p>Number + year: <strong>10001/26</strong></p>
                  <p>All three: <strong>DHS/10001/26</strong></p>
                  <p>Custom suffix: <strong>DHS/10001/ABC</strong></p>
                </div>
              </div>
            </div>
          )}

          {/* ADDRESS TAB */}
          {activeTab === 'address' && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">City</label>
                  <input type="text" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={INPUT} readOnly={!canEdit} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">State</label>
                  <input type="text" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className={INPUT} readOnly={!canEdit} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Pin Code</label>
                  <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={INPUT} placeholder="302001" readOnly={!canEdit} />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Address Points <span className="text-xs text-gray-400">(used in documents)</span>
                  </label>
                  {canEdit && (
                    <button onClick={addAddressPoint} className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800">
                      <Plus className="h-3.5 w-3.5" />Add Point
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  {form.address_points.map((point, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <span className="text-sm text-gray-400 w-6 text-right flex-shrink-0">{index + 1}.</span>
                      <input type="text" value={point} onChange={(e) => updateAddressPoint(index, e.target.value)} className={`flex-1 ${INPUT}`} placeholder={`Address line ${index + 1}`} readOnly={!canEdit} />
                      {canEdit && (
                        <button onClick={() => removeAddressPoint(index)} className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition-colors">
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {form.address_points.length === 0 && (
                    <div className={`border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl p-6 text-center ${canEdit ? 'cursor-pointer hover:border-indigo-300' : 'cursor-default'}`} onClick={() => canEdit && addAddressPoint()}>
                      <Plus className="h-6 w-6 text-gray-300 mx-auto mb-2" />
                      <p className="text-sm text-gray-400">{canEdit ? 'Click to add address points' : 'No address points added'}</p>
                      <p className="text-xs text-gray-300 mt-1">These will appear on receipts and certificates</p>
                    </div>
                  )}
                </div>
                {form.address_points.length > 0 && (
                  <div className="mt-4 bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Preview (on documents):</p>
                    {form.address_points.map((point, i) => point && <p key={i} className="text-xs text-gray-600 dark:text-gray-300">{point}</p>)}
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

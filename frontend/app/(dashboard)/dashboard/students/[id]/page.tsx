'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import {
  ArrowLeft, Pencil, Loader2, GraduationCap,
  Phone, Mail, User, FileText, ChevronDown,
  MapPin, School, AlertCircle,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Student {
  id: number;
  enrollment_no: string; sr_no: string;
  first_name: string; last_name: string;
  date_of_birth: string; place_of_birth: string;
  gender: string; blood_group: string;
  religion: string; category: string; nationality: string;
  belongs_to: string; mark_of_identification: string;
  is_handicapped: boolean;
  student_aadhar_no: string; aadhar_no: string;
  mobile: string; school_email: string; personal_email: string;
  photo_url: string; student_remarks: string;
  class_id: number; section_id: number;
  class_name: string; section_name: string;
  academic_year: string; school_name: string;
  admission_date: string; status: string;
  // Family
  father_name: string; father_mobile: string; father_email: string;
  father_occupation: string; father_occupation_details: string;
  father_aadhar_no: string; father_aadhar_front: string; father_aadhar_back: string;
  father_photo_url: string; pan_no: string;
  mother_name: string; mother_mobile: string; mother_email: string;
  mother_occupation: string; mother_occupation_details: string;
  mother_aadhar_no: string; mother_aadhar_front: string; mother_aadhar_back: string;
  mother_photo_url: string;
  guardian_name: string; guardian_mobile: string; guardian_relation: string;
  guardian_address: string; guardian_photo: string;
  // Address
  address_line1: string; address_line2: string;
  city: string; state: string; pincode: string; country: string;
  // Previous
  is_pre_registered: boolean; pre_registration_no: string;
  prev_school_name: string; prev_board: string; prev_class: string;
  prev_percentage: string; tc_no: string;
  // Documents
  birth_certificate_no: string; birth_certificate: string;
  student_aadhar_front: string; student_aadhar_back: string;
  admission_form: string; affidavit: string; last_tc: string;
}

interface Document {
  id: number; document_type: string; document_name: string;
  document_url: string; uploaded_at: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  active:      { label: 'Active',    color: '#059669', bg: '#ecfdf5' },
  inactive:    { label: 'Inactive',  color: '#6b7280', bg: '#f3f4f6' },
  transferred: { label: 'TC Issued', color: '#2563eb', bg: '#eff6ff' },
  passed_out:  { label: 'Detained',  color: '#d97706', bg: '#fffbeb' },
  dropped:     { label: 'Left',      color: '#dc2626', bg: '#fef2f2' },
};

const TABS = ['Profile', 'Family', 'Address', 'Previous School', 'Documents'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function Field({ label, value }: { label: string; value?: string | boolean | null }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div>
      <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-0.5">{label}</p>
      <p className="text-sm text-gray-900 dark:text-white">
        {typeof value === 'boolean' ? (value ? 'Yes' : 'No') : value}
      </p>
    </div>
  );
}

function SectionHead({ title }: { title: string }) {
  return (
    <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest pb-2 border-b border-gray-100 dark:border-gray-700 mb-4">
      {title}
    </h3>
  );
}

function ImgThumb({ src, alt }: { src?: string; alt: string }) {
  if (!src) return null;
  return (
    <div>
      <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-1">{alt}</p>
      <img src={src} alt={alt} className="h-24 w-32 object-cover rounded-xl border border-gray-200 dark:border-gray-700" />
    </div>
  );
}

function Avatar({ student }: { student: Student }) {
  const palette = ['#4f46e5', '#7c3aed', '#0891b2', '#059669', '#d97706', '#dc2626'];
  const bg = palette[(student.first_name?.charCodeAt(0) || 0) % palette.length];
  const initials = `${student.first_name?.[0] || ''}${student.last_name?.[0] || ''}`.toUpperCase();
  if (student.photo_url) {
    return <img src={student.photo_url} alt={student.first_name} className="h-24 w-24 rounded-2xl object-cover border-4 border-white dark:border-gray-800 shadow-lg" />;
  }
  return (
    <div
      className="h-24 w-24 rounded-2xl flex items-center justify-center text-white text-2xl font-bold border-4 border-white dark:border-gray-800 shadow-lg"
      style={{ background: bg }}
    >
      {initials || <User className="h-10 w-10" />}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function StudentProfilePage() {
  const router   = useRouter();
  const params   = useParams();
  const id       = params.id as string;

  const [student,   setStudent]   = useState<Student | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [tab,       setTab]       = useState(0);
  const [user,      setUser]      = useState<any>(null);

  // Status change
  const [statusOpen,    setStatusOpen]    = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);

  useEffect(() => {
    setUser(getUser());
    fetchStudent();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchStudent = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/students/${id}`);
      setStudent(res.data.student);
      setDocuments(res.data.documents || []);
    } catch {
      toast.error('Failed to load student');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!student) return;
    const name = [student.first_name, student.last_name].filter(Boolean).join(' ');
    if (!confirm(`Change status of "${name}" to ${STATUS_MAP[newStatus]?.label}?`)) return;
    setChangingStatus(true);
    setStatusOpen(false);
    try {
      await api.patch(`/students/${id}/status`, { status: newStatus });
      toast.success('Status updated!');
      fetchStudent();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    } finally {
      setChangingStatus(false);
    }
  };

  const canManage = user?.role === 'Super Admin' || user?.role === 'Branch Admin';

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-3">
        <AlertCircle className="h-12 w-12 text-red-400" />
        <p className="text-gray-500 dark:text-gray-400">Student not found</p>
        <button onClick={() => router.push('/dashboard/students')} className="text-indigo-600 text-sm hover:underline">
          Back to students
        </button>
      </div>
    );
  }

  const si       = STATUS_MAP[student.status] || STATUS_MAP.active;
  const fullName = [student.first_name, student.last_name].filter(Boolean).join(' ');

  // ── Tab content ────────────────────────────────────────────────────────────

  const ProfileTab = () => (
    <div className="space-y-6">
      <div>
        <SectionHead title="Personal Information" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          <Field label="Enrollment No"  value={student.enrollment_no} />
          <Field label="SR No"          value={student.sr_no} />
          <Field label="Academic Year"  value={student.academic_year} />
          <Field label="Admission Date" value={student.admission_date ? new Date(student.admission_date).toLocaleDateString('en-IN') : ''} />
          <Field label="Date of Birth"  value={student.date_of_birth ? new Date(student.date_of_birth).toLocaleDateString('en-IN') : ''} />
          <Field label="Place of Birth" value={student.place_of_birth} />
          <Field label="Gender"         value={student.gender ? student.gender.charAt(0).toUpperCase() + student.gender.slice(1) : ''} />
          <Field label="Blood Group"    value={student.blood_group} />
          <Field label="Religion"       value={student.religion} />
          <Field label="Category"       value={student.category} />
          <Field label="Nationality"    value={student.nationality} />
          <Field label="Belongs To"     value={student.belongs_to} />
          <Field label="Mark of Identification" value={student.mark_of_identification} />
          <Field label="Is Handicapped" value={student.is_handicapped} />
        </div>
      </div>

      <div>
        <SectionHead title="Contact Information" />
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <Field label="Student Aadhar No" value={student.student_aadhar_no || student.aadhar_no} />
          <Field label="Mobile"            value={student.mobile} />
          <Field label="School Email"      value={student.school_email} />
          <Field label="Personal Email"    value={student.personal_email} />
        </div>
      </div>

      {student.student_remarks && (
        <div>
          <SectionHead title="Remarks" />
          <p className="text-sm text-gray-700 dark:text-gray-300">{student.student_remarks}</p>
        </div>
      )}
    </div>
  );

  const FamilyTab = () => (
    <div className="space-y-8">
      <div>
        <SectionHead title="Father's Details" />
        <div className="flex flex-col sm:flex-row gap-6">
          {student.father_photo_url && (
            <img src={student.father_photo_url} alt="Father" className="h-20 w-20 rounded-xl object-cover border border-gray-200 dark:border-gray-700 flex-shrink-0" />
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 flex-1">
            <Field label="Name"       value={student.father_name} />
            <Field label="Mobile"     value={student.father_mobile} />
            <Field label="Email"      value={student.father_email} />
            <Field label="Occupation" value={student.father_occupation} />
            {student.father_occupation === 'Other' && (
              <Field label="Details"  value={student.father_occupation_details} />
            )}
            <Field label="Aadhar No"  value={student.father_aadhar_no} />
            <Field label="PAN No"     value={student.pan_no} />
          </div>
        </div>
        {(student.father_aadhar_front || student.father_aadhar_back) && (
          <div className="flex gap-4 mt-4">
            <ImgThumb src={student.father_aadhar_front} alt="Father Aadhar Front" />
            <ImgThumb src={student.father_aadhar_back}  alt="Father Aadhar Back" />
          </div>
        )}
      </div>

      <div>
        <SectionHead title="Mother's Details" />
        <div className="flex flex-col sm:flex-row gap-6">
          {student.mother_photo_url && (
            <img src={student.mother_photo_url} alt="Mother" className="h-20 w-20 rounded-xl object-cover border border-gray-200 dark:border-gray-700 flex-shrink-0" />
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 flex-1">
            <Field label="Name"       value={student.mother_name} />
            <Field label="Mobile"     value={student.mother_mobile} />
            <Field label="Email"      value={student.mother_email} />
            <Field label="Occupation" value={student.mother_occupation} />
            {student.mother_occupation === 'Other' && (
              <Field label="Details"  value={student.mother_occupation_details} />
            )}
            <Field label="Aadhar No"  value={student.mother_aadhar_no} />
          </div>
        </div>
        {(student.mother_aadhar_front || student.mother_aadhar_back) && (
          <div className="flex gap-4 mt-4">
            <ImgThumb src={student.mother_aadhar_front} alt="Mother Aadhar Front" />
            <ImgThumb src={student.mother_aadhar_back}  alt="Mother Aadhar Back" />
          </div>
        )}
      </div>

      {student.guardian_name && (
        <div>
          <SectionHead title="Guardian" />
          <div className="flex flex-col sm:flex-row gap-6">
            {student.guardian_photo && (
              <img src={student.guardian_photo} alt="Guardian" className="h-20 w-20 rounded-xl object-cover border border-gray-200 dark:border-gray-700 flex-shrink-0" />
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 flex-1">
              <Field label="Name"     value={student.guardian_name} />
              <Field label="Mobile"   value={student.guardian_mobile} />
              <Field label="Relation" value={student.guardian_relation} />
              <Field label="Address"  value={student.guardian_address} />
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const AddressTab = () => (
    <div className="space-y-6">
      <div>
        <SectionHead title="Current Address" />
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <Field label="Address Line 1" value={student.address_line1} />
          <Field label="Address Line 2" value={student.address_line2} />
          <Field label="City"           value={student.city} />
          <Field label="State"          value={student.state} />
          <Field label="Pincode"        value={student.pincode} />
          <Field label="Country"        value={student.country} />
        </div>
      </div>
    </div>
  );

  const PrevTab = () => (
    <div className="space-y-6">
      {student.is_pre_registered && (
        <div className="flex items-center gap-2 text-sm text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl px-4 py-2.5 border border-indigo-100 dark:border-indigo-800">
          <School className="h-4 w-4" />
          Pre-Registered — Receipt No: <strong>{student.pre_registration_no || 'N/A'}</strong>
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Field label="Previous School" value={student.prev_school_name} />
        <Field label="Board"           value={student.prev_board} />
        <Field label="Last Class"      value={student.prev_class} />
        <Field label="Percentage"      value={student.prev_percentage} />
        <Field label="TC Number"       value={student.tc_no} />
      </div>
      {student.last_tc && (
        <div className="mt-2">
          <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">Last TC</p>
          <a
            href={student.last_tc}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 text-sm text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            <FileText className="h-4 w-4" /> View Document
          </a>
        </div>
      )}
    </div>
  );

  const DocsTab = () => {
    const docFields: { label: string; src?: string; isFile?: boolean }[] = [
      { label: 'Birth Certificate',       src: student.birth_certificate, isFile: true },
      { label: 'Student Aadhar — Front',  src: student.student_aadhar_front },
      { label: 'Student Aadhar — Back',   src: student.student_aadhar_back },
      { label: 'Admission Form',          src: student.admission_form, isFile: true },
      { label: 'Affidavit',               src: student.affidavit, isFile: true },
    ];

    const hasDocs = docFields.some(d => d.src) || documents.length > 0;

    return (
      <div className="space-y-5">
        {student.birth_certificate_no && (
          <Field label="Birth Certificate No" value={student.birth_certificate_no} />
        )}
        {hasDocs ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {docFields.map(doc =>
              doc.src ? (
                <div key={doc.label}>
                  <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">{doc.label}</p>
                  {doc.isFile ? (
                    <a
                      href={doc.src}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 text-sm text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      <FileText className="h-4 w-4" /> View File
                    </a>
                  ) : (
                    <img src={doc.src} alt={doc.label} className="h-32 w-full object-cover rounded-xl border border-gray-200 dark:border-gray-700" />
                  )}
                </div>
              ) : null
            )}
          </div>
        ) : (
          <div className="text-center py-12 text-gray-400 dark:text-gray-600">
            <FileText className="h-10 w-10 mx-auto mb-2" />
            <p className="text-sm">No documents uploaded</p>
          </div>
        )}
      </div>
    );
  };

  const CONTENT = [ProfileTab, FamilyTab, AddressTab, PrevTab, DocsTab];
  const Current  = CONTENT[tab];

  return (
    <div className="space-y-5 max-w-5xl">
      <Toaster position="top-right" />

      {statusOpen && <div className="fixed inset-0 z-10" onClick={() => setStatusOpen(false)} />}

      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => router.push('/dashboard/students')}
          className="p-2 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white truncate">{fullName}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{student.school_name}</p>
        </div>
        {canManage && (
          <button
            onClick={() => router.push(`/dashboard/students/${id}/edit`)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white hover:opacity-90 transition-all"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
          >
            <Pencil className="h-4 w-4" /> Edit
          </button>
        )}
      </div>

      {/* Student card */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-6">
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          <Avatar student={student} />

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-3 mb-3">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">{fullName}</h2>
              <span
                className="text-xs font-medium px-2.5 py-1 rounded-full"
                style={{ background: si.bg, color: si.color }}
              >
                {si.label}
              </span>
              {canManage && (
                <div className="relative">
                  <button
                    onClick={() => setStatusOpen(o => !o)}
                    disabled={changingStatus}
                    className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                  >
                    {changingStatus ? <Loader2 className="h-3 w-3 animate-spin" /> : <ChevronDown className="h-3 w-3" />}
                    Change
                  </button>
                  {statusOpen && (
                    <div className="absolute left-0 top-6 z-20 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl shadow-lg py-1 min-w-[140px]">
                      {Object.entries(STATUS_MAP).map(([val, { label }]) => (
                        <button
                          key={val}
                          onClick={() => handleStatusChange(val)}
                          disabled={student.status === val}
                          className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                            student.status === val
                              ? 'text-gray-300 dark:text-gray-600 cursor-default'
                              : 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
              <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                <GraduationCap className="h-4 w-4 text-indigo-500 flex-shrink-0" />
                <span>{student.class_name} – {student.section_name}</span>
              </div>
              <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                <FileText className="h-4 w-4 text-indigo-500 flex-shrink-0" />
                <span className="font-mono text-xs">{student.enrollment_no}</span>
              </div>
              {student.father_mobile && (
                <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                  <Phone className="h-4 w-4 text-indigo-500 flex-shrink-0" />
                  <span>{student.father_mobile}</span>
                </div>
              )}
              {(student.school_email || student.personal_email) && (
                <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                  <Mail className="h-4 w-4 text-indigo-500 flex-shrink-0" />
                  <span className="truncate">{student.school_email || student.personal_email}</span>
                </div>
              )}
              {student.city && (
                <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                  <MapPin className="h-4 w-4 text-indigo-500 flex-shrink-0" />
                  <span>{[student.city, student.state].filter(Boolean).join(', ')}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 mt-4 text-xs text-gray-500 dark:text-gray-400">
              <span className="px-2 py-1 rounded-lg bg-gray-100 dark:bg-gray-800">{student.academic_year}</span>
              {student.gender && <span className="px-2 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 capitalize">{student.gender}</span>}
              {student.blood_group && <span className="px-2 py-1 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">{student.blood_group}</span>}
              {student.category && <span className="px-2 py-1 rounded-lg bg-gray-100 dark:bg-gray-800">{student.category}</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-1.5">
        <div className="flex gap-1 flex-wrap">
          {TABS.map((t, i) => (
            <button
              key={i}
              onClick={() => setTab(i)}
              className={`flex-1 px-3 py-2 rounded-xl text-sm font-medium transition-all min-w-[80px] ${
                tab === i
                  ? 'text-white shadow-sm'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
              }`}
              style={tab === i ? { background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' } : {}}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-6">
        <Current />
      </div>
    </div>
  );
}

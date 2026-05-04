'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import {
  ArrowLeft, ChevronLeft, ChevronRight, Check,
  Loader2, Upload, X, Camera, Plus,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ClassItem    { id: number; name: string; display_order: number; }
interface SectionItem  { id: number; name: string; class_id: number; }

type FormState = {
  // Basic
  sr_no: string; academic_year: string; school_id: string;
  class_id: string; section_id: string;
  full_name: string; first_name: string; last_name: string;
  date_of_birth: string; place_of_birth: string;
  gender: string; blood_group: string;
  religion: string; category: string; nationality: string;
  belongs_to: string; mark_of_identification: string;
  is_handicapped: boolean;
  student_aadhar_no: string; mobile: string;
  school_email: string; personal_email: string;
  photo_url: string; student_remarks: string;
  // Family
  father_name: string; father_mobile: string; father_email: string;
  father_occupation: string; father_occupation_details: string;
  father_aadhar_no: string; father_aadhar_front: string; father_aadhar_back: string;
  father_photo_url: string; pan_no: string;
  mother_name: string; mother_mobile: string; mother_email: string;
  mother_occupation: string; mother_occupation_details: string;
  mother_aadhar_no: string; mother_aadhar_front: string; mother_aadhar_back: string;
  mother_photo_url: string;
  show_guardian: boolean;
  guardian_name: string; guardian_mobile: string; guardian_relation: string;
  guardian_address: string; guardian_photo: string;
  // Address
  address_line1: string; address_line2: string;
  city: string; state: string; pincode: string; country: string;
  perm_address: string; perm_city: string; perm_state: string; perm_pincode: string;
  same_address: boolean;
  // Previous school
  is_pre_registered: boolean; pre_registration_no: string;
  prev_school_name: string; prev_board: string; prev_class: string;
  prev_percentage: string; tc_no: string;
  // Documents
  birth_certificate_no: string; birth_certificate: string;
  student_aadhar_front: string; student_aadhar_back: string;
  admission_form: string; affidavit: string; last_tc: string;
  // Other
  admission_date: string;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const TABS = [
  { label: 'Basic Info'      },
  { label: 'Family Details'  },
  { label: 'Address'         },
  { label: 'Previous School' },
  { label: 'Documents'       },
  { label: 'Other Info'      },
];

const BLOOD_GROUPS        = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const DEFAULT_CATEGORIES  = ['General', 'OBC', 'SC', 'ST', 'EWS'];
const DEFAULT_RELIGIONS   = ['Hindu', 'Muslim', 'Christian', 'Sikh', 'Buddhist', 'Jain', 'Parsi', 'Other'];
const OCCUPATIONS         = ['Service', 'Business', 'Farmer', 'Doctor', 'Engineer', 'Teacher', 'Other'];

const CITIES_BY_STATE: Record<string, string[]> = {
  'Andhra Pradesh':   ['Visakhapatnam','Vijayawada','Guntur','Nellore','Kurnool','Tirupati','Kakinada','Rajahmundry','Kadapa','Anantapur'],
  'Arunachal Pradesh':['Itanagar','Naharlagun','Pasighat','Tezpur'],
  'Assam':            ['Guwahati','Silchar','Dibrugarh','Jorhat','Nagaon','Tinsukia','Tezpur','Bongaigaon'],
  'Bihar':            ['Patna','Gaya','Bhagalpur','Muzaffarpur','Purnia','Darbhanga','Bihar Sharif','Arrah','Begusarai','Katihar'],
  'Chhattisgarh':     ['Raipur','Bhilai','Bilaspur','Korba','Durg','Rajnandgaon','Jagdalpur','Ambikapur'],
  'Goa':              ['Panaji','Margao','Vasco da Gama','Mapusa','Ponda'],
  'Gujarat':          ['Ahmedabad','Surat','Vadodara','Rajkot','Bhavnagar','Jamnagar','Junagadh','Gandhinagar','Anand','Nadiad','Morbi','Surendranagar'],
  'Haryana':          ['Faridabad','Gurgaon','Panipat','Ambala','Yamunanagar','Rohtak','Hisar','Karnal','Sonipat','Panchkula','Bhiwani','Sirsa'],
  'Himachal Pradesh': ['Shimla','Mandi','Solan','Dharamsala','Kullu','Hamirpur','Una','Bilaspur'],
  'Jharkhand':        ['Ranchi','Jamshedpur','Dhanbad','Bokaro','Deoghar','Hazaribagh','Giridih','Ramgarh'],
  'Karnataka':        ['Bengaluru','Hubli','Mysuru','Mangaluru','Belagavi','Kalaburagi','Ballari','Vijayapura','Davangere','Shivamogga','Tumkur','Bidar'],
  'Kerala':           ['Thiruvananthapuram','Kochi','Kozhikode','Thrissur','Kollam','Kannur','Palakkad','Alappuzha','Malappuram','Kottayam'],
  'Madhya Pradesh':   ['Indore','Bhopal','Jabalpur','Gwalior','Ujjain','Sagar','Dewas','Satna','Ratlam','Rewa','Singrauli'],
  'Maharashtra':      ['Mumbai','Pune','Nagpur','Thane','Nashik','Aurangabad','Solapur','Kolhapur','Amravati','Nanded','Sangli','Jalgaon','Akola','Latur','Dhule','Ahmednagar'],
  'Manipur':          ['Imphal','Thoubal','Kakching','Churachandpur'],
  'Meghalaya':        ['Shillong','Tura','Jowai'],
  'Mizoram':          ['Aizawl','Lunglei','Champhai'],
  'Nagaland':         ['Kohima','Dimapur','Mokokchung'],
  'Odisha':           ['Bhubaneswar','Cuttack','Rourkela','Brahmapur','Sambalpur','Puri','Balasore','Bhadrak','Baripada'],
  'Punjab':           ['Ludhiana','Amritsar','Jalandhar','Patiala','Bathinda','Mohali','Pathankot','Hoshiarpur','Moga','Firozpur'],
  'Rajasthan':        ['Jaipur','Jodhpur','Kota','Bikaner','Ajmer','Udaipur','Bhilwara','Alwar','Bharatpur','Sikar','Pali','Sri Ganganagar','Barmer','Jhunjhunu','Chittorgarh'],
  'Sikkim':           ['Gangtok','Namchi','Geyzing','Mangan'],
  'Tamil Nadu':       ['Chennai','Coimbatore','Madurai','Tiruchirappalli','Salem','Tirunelveli','Tiruppur','Vellore','Erode','Thoothukudi','Dindigul','Thanjavur'],
  'Telangana':        ['Hyderabad','Warangal','Nizamabad','Khammam','Karimnagar','Ramagundam','Mahbubnagar','Nalgonda','Adilabad'],
  'Tripura':          ['Agartala','Dharmanagar','Udaipur','Kailasahar'],
  'Uttar Pradesh':    ['Lucknow','Agra','Varanasi','Kanpur','Meerut','Prayagraj','Ghaziabad','Noida','Bareilly','Aligarh','Moradabad','Saharanpur','Gorakhpur','Mathura','Jhansi','Muzaffarnagar','Firozabad','Rampur','Shahjahanpur'],
  'Uttarakhand':      ['Dehradun','Haridwar','Roorkee','Haldwani','Rudrapur','Kashipur','Rishikesh','Nainital'],
  'West Bengal':      ['Kolkata','Howrah','Asansol','Siliguri','Durgapur','Bardhaman','Malda','Baharampur','Kharagpur'],
  'Andaman and Nicobar Islands': ['Port Blair'],
  'Chandigarh':       ['Chandigarh'],
  'Dadra and Nagar Haveli and Daman and Diu': ['Daman','Silvassa','Diu'],
  'Delhi':            ['New Delhi','Noida','Dwarka','Rohini','Janakpuri','Karol Bagh','Saket','Lajpat Nagar'],
  'Jammu and Kashmir':['Srinagar','Jammu','Anantnag','Baramulla','Sopore','Kathua','Udhampur'],
  'Ladakh':           ['Leh','Kargil'],
  'Lakshadweep':      ['Kavaratti'],
  'Puducherry':       ['Puducherry','Karaikal','Mahe','Yanam'],
};

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

function getDefaultYear() {
  const now = new Date();
  const sy  = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${sy}-${String(sy + 1).slice(2)}`;
}

const ACADEMIC_YEARS = Array.from({ length: 11 }, (_, i) => {
  const sy = 2020 + i;
  return `${sy}-${String(sy + 1).slice(2)}`;
});

const EMPTY: FormState = {
  sr_no: '', academic_year: getDefaultYear(), school_id: '',
  class_id: '', section_id: '',
  full_name: '', first_name: '', last_name: '',
  date_of_birth: '', place_of_birth: '',
  gender: '', blood_group: '',
  religion: '', category: '', nationality: 'Indian',
  belongs_to: '', mark_of_identification: '',
  is_handicapped: false,
  student_aadhar_no: '', mobile: '',
  school_email: '', personal_email: '',
  photo_url: '', student_remarks: '',
  father_name: '', father_mobile: '', father_email: '',
  father_occupation: '', father_occupation_details: '',
  father_aadhar_no: '', father_aadhar_front: '', father_aadhar_back: '',
  father_photo_url: '', pan_no: '',
  mother_name: '', mother_mobile: '', mother_email: '',
  mother_occupation: '', mother_occupation_details: '',
  mother_aadhar_no: '', mother_aadhar_front: '', mother_aadhar_back: '',
  mother_photo_url: '',
  show_guardian: false,
  guardian_name: '', guardian_mobile: '', guardian_relation: '',
  guardian_address: '', guardian_photo: '',
  address_line1: '', address_line2: '',
  city: '', state: '', pincode: '', country: 'India',
  perm_address: '', perm_city: '', perm_state: '', perm_pincode: '',
  same_address: false,
  is_pre_registered: false, pre_registration_no: '',
  prev_school_name: '', prev_board: '', prev_class: '',
  prev_percentage: '', tc_no: '',
  birth_certificate_no: '', birth_certificate: '',
  student_aadhar_front: '', student_aadhar_back: '',
  admission_form: '', affidavit: '', last_tc: '',
  admission_date: new Date().toISOString().split('T')[0],
};

// ─── Shared style ─────────────────────────────────────────────────────────────

const iCls =
  'w-full px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm ' +
  'text-gray-900 dark:text-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500';

const iErr =
  'w-full px-3 py-2.5 border border-red-400 rounded-xl text-sm ' +
  'text-gray-900 dark:text-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-red-400';

function Lbl({ children, req }: { children: React.ReactNode; req?: boolean }) {
  return (
    <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1 uppercase tracking-wide">
      {children}{req && <span className="text-red-500 ml-0.5">*</span>}
    </label>
  );
}

function Toggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 rounded-full transition-colors ${on ? 'bg-indigo-600' : 'bg-gray-200 dark:bg-gray-700'}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform mt-0.5 ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </button>
  );
}

function SectionHead({ title }: { title: string }) {
  return (
    <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest pb-2 border-b border-gray-100 dark:border-gray-700 mb-4">
      {title}
    </h3>
  );
}

// Dropdown with ability to add & persist custom options via localStorage
function SelectWithAdd({
  value, onChange, defaultOptions, storageKey, placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  defaultOptions: string[];
  storageKey: string;
  placeholder?: string;
}) {
  const [custom, setCustom] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch { return []; }
  });
  const [adding, setAdding] = useState(false);
  const [newVal, setNewVal] = useState('');

  const allOpts = [...defaultOptions, ...custom.filter(c => !defaultOptions.includes(c))];

  const confirm = () => {
    const t = newVal.trim();
    if (!t || allOpts.includes(t)) { setAdding(false); setNewVal(''); return; }
    const updated = [...custom, t];
    setCustom(updated);
    localStorage.setItem(storageKey, JSON.stringify(updated));
    onChange(t);
    setAdding(false);
    setNewVal('');
  };

  if (adding) {
    return (
      <div className="flex gap-2">
        <input
          autoFocus
          className={iCls}
          value={newVal}
          onChange={e => setNewVal(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); confirm(); } if (e.key === 'Escape') { setAdding(false); setNewVal(''); } }}
          placeholder="Type new option and press Enter"
        />
        <button type="button" onClick={confirm}
          className="px-3 rounded-xl bg-indigo-600 text-white text-sm hover:bg-indigo-700 flex-shrink-0">
          Add
        </button>
        <button type="button" onClick={() => { setAdding(false); setNewVal(''); }}
          className="px-3 rounded-xl border border-gray-200 dark:border-gray-700 text-sm text-gray-600 dark:text-gray-300 flex-shrink-0">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <select className={iCls} value={value} onChange={e => onChange(e.target.value)}>
        <option value="">{placeholder || 'Select'}</option>
        {allOpts.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      <button type="button" onClick={() => setAdding(true)}
        title="Add custom option"
        className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400
          hover:border-indigo-400 hover:text-indigo-600 dark:hover:border-indigo-500 dark:hover:text-indigo-400
          transition-colors flex-shrink-0">
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

// City dropdown that auto-populates based on selected state
function CitySelect({ state, value, onChange }: { state: string; value: string; onChange: (v: string) => void }) {
  const cities = CITIES_BY_STATE[state] || [];
  const isCustom = !!(value && !cities.includes(value));
  const [showOther, setShowOther] = useState(isCustom);

  useEffect(() => { setShowOther(false); }, [state]);

  if (!state) {
    return <input className={iCls} value={value} onChange={e => onChange(e.target.value)} placeholder="Select state first" disabled />;
  }

  return (
    <div className="space-y-1">
      <select
        className={iCls}
        value={isCustom ? '__other__' : value}
        onChange={e => {
          if (e.target.value === '__other__') { setShowOther(true); onChange(''); }
          else { setShowOther(false); onChange(e.target.value); }
        }}
      >
        <option value="">Select city</option>
        {cities.map(c => <option key={c} value={c}>{c}</option>)}
        <option value="__other__">Other (type below)</option>
      </select>
      {(isCustom || showOther) && (
        <input
          autoFocus
          className={iCls}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder="Type city name"
        />
      )}
    </div>
  );
}

// ─── Image Upload ─────────────────────────────────────────────────────────────

function ImgUpload({ value, onChange, label, circular }: {
  value: string; onChange: (v: string) => void; label: string; circular?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const handle = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const r = new FileReader();
    r.onload = e => onChange(e.target?.result as string);
    r.readAsDataURL(file);
  };
  const shape = circular ? 'rounded-full h-20 w-20' : 'rounded-xl h-20 w-28';
  return (
    <div>
      <Lbl>{label}</Lbl>
      <div className="mt-1">
        {value ? (
          <div className="relative inline-block">
            <img src={value} alt={label} className={`${shape} object-cover border-2 border-indigo-200 dark:border-indigo-700`} />
            <button
              type="button" onClick={() => onChange('')}
              className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-500 text-white flex items-center justify-center shadow"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <button
            type="button" onClick={() => ref.current?.click()}
            className={`${shape} border-2 border-dashed border-gray-300 dark:border-gray-600 flex flex-col items-center
              justify-center gap-1 hover:border-indigo-400 transition-colors bg-gray-50 dark:bg-gray-800 text-gray-400`}
          >
            <Camera className="h-5 w-5" />
            <span className="text-xs">Upload</span>
          </button>
        )}
        <input ref={ref} type="file" accept="image/*" className="hidden" onChange={e => handle(e.target.files?.[0])} />
      </div>
    </div>
  );
}

// ─── File Upload ──────────────────────────────────────────────────────────────

function FileUp({ value, onChange, label }: {
  value: string; onChange: (v: string) => void; label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const handle = (file?: File) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = e => onChange(e.target?.result as string);
    r.readAsDataURL(file);
  };
  return (
    <div>
      <Lbl>{label}</Lbl>
      <div className="flex items-center gap-2 mt-1">
        <button
          type="button" onClick={() => ref.current?.click()}
          className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700
            text-sm text-gray-600 dark:text-gray-300 hover:border-indigo-400 hover:text-indigo-600
            dark:hover:border-indigo-500 dark:hover:text-indigo-400 transition-colors bg-gray-50 dark:bg-gray-800"
        >
          <Upload className="h-4 w-4" />
          Choose File
        </button>
        {value
          ? <span className="flex items-center gap-1.5 text-sm text-green-600 dark:text-green-400">
              <Check className="h-4 w-4" /> Selected
              <button type="button" onClick={() => onChange('')} className="text-red-400 ml-1"><X className="h-3 w-3" /></button>
            </span>
          : <span className="text-xs text-gray-400">No file chosen</span>
        }
        <input ref={ref} type="file" className="hidden" onChange={e => handle(e.target.files?.[0])} />
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function NewStudentPage() {
  const router      = useRouter();
  const [form, setF]      = useState<FormState>(EMPTY);
  const [tab, setTab]     = useState(0);
  const [classes, setCls] = useState<ClassItem[]>([]);
  const [sections, setSec] = useState<SectionItem[]>([]);
  const [schools, setSch]  = useState<any[]>([]);
  const [submitting, setSub] = useState(false);
  const [errors, setErr]     = useState<Record<string, string>>({});
  const [success, setSucc]   = useState(false);
  const [enrollment, setEnr]       = useState('');
  const [newId, setNewId]          = useState<number | null>(null);
  const [user, setUser]            = useState<any>(null);
  const [enrollPreview, setEnrollPreview] = useState<string>('');

  // Transport
  const [enrollTransport, setEnrollTransport]   = useState(false);
  const [transportSlabs, setTransportSlabs]     = useState<{ id: number; label: string; monthly_amount: string }[]>([]);
  const [transportSlabId, setTransportSlabId]   = useState('');
  const [transportPickup, setTransportPickup]   = useState('');

  const f = <K extends keyof FormState>(k: K) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setF(p => ({ ...p, [k]: e.target.value }));

  const set = <K extends keyof FormState>(k: K) => (v: FormState[K]) =>
    setF(p => ({ ...p, [k]: v }));

  useEffect(() => {
    if (!can('students', 'create')) {
      router.push('/dashboard/students');
      return;
    }
    const u = getUser();
    setUser(u);
    api.get('/classes').then(r => setCls(r.data.classes)).catch(() => {});
    if (u?.role === 'Super Admin') {
      api.get('/schools').then(r => setSch(r.data.schools)).catch(() => {});
    }
  }, []);

  // Fetch school enrollment settings to build the preview
  useEffect(() => {
    const schoolId = user?.school_id
      ? user.school_id
      : form.school_id ? parseInt(form.school_id) : null;
    if (!schoolId) return;

    api.get(`/schools/${schoolId}`).then(r => {
      const s = r.data.school;
      if (!s) return;
      const prefix     = s.enrollment_prefix      || '';
      const start      = s.enrollment_start        || 1001;
      const yearFormat = s.enrollment_year_format  || 'none';
      const parts: string[] = [];
      if (prefix) parts.push(prefix);
      parts.push(String(start));
      const yr = new Date().getFullYear();
      if (yearFormat === 'last2') parts.push(String(yr).slice(-2));
      else if (yearFormat === 'full') parts.push(String(yr));
      setEnrollPreview(parts.join('/'));
    }).catch(() => {});
  }, [user, form.school_id]);

  useEffect(() => {
    if (form.class_id) {
      api.get('/classes/sections', { params: { class_id: form.class_id } })
        .then(r => setSec(r.data.sections))
        .catch(() => setSec([]));
      setF(p => ({ ...p, section_id: '' }));
    } else {
      setSec([]);
    }
  }, [form.class_id]);

  // Fetch active transport slabs whenever academic_year changes
  useEffect(() => {
    if (!form.academic_year) return;
    api.get(`/fee/transport/slabs?session=${form.academic_year}`)
      .then(r => setTransportSlabs((r.data.slabs || []).filter((s: any) => s.is_active)))
      .catch(() => setTransportSlabs([]));
  }, [form.academic_year]);

  // Auto-fill permanent address when "same" is toggled
  useEffect(() => {
    if (form.same_address) {
      setF(p => ({
        ...p,
        perm_address: p.address_line1,
        perm_city:    p.city,
        perm_state:   p.state,
        perm_pincode: p.pincode,
      }));
    }
  }, [form.same_address, form.address_line1, form.city, form.state, form.pincode]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.full_name.trim()) e.full_name     = 'Required';
    if (!form.class_id)         e.class_id      = 'Required';
    if (!form.section_id)       e.section_id    = 'Required';
    if (!form.academic_year)    e.academic_year = 'Required';
    setErr(e);
    return e;
  };

  const handleSubmit = async () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      if (errs.academic_year && !errs.full_name && !errs.class_id && !errs.section_id) {
        toast.error('Please select Academic Year (Other Info tab)');
        setTab(5);
      } else {
        toast.error('Please fill required fields (Basic Info tab)');
        setTab(0);
      }
      return;
    }
    setSub(true);
    try {
      // Split full_name into first_name + last_name
      const nameParts  = form.full_name.trim().split(/\s+/);
      const first_name = nameParts[0] || '';
      const last_name  = nameParts.slice(1).join(' ');

      const body: Record<string, any> = {
        class_id:      parseInt(form.class_id),
        section_id:    parseInt(form.section_id),
        academic_year: form.academic_year,
        first_name,
        last_name:     last_name || undefined,
        admission_date: form.admission_date || undefined,
        status: 'active',
      };

      // Optional string fields — only include if non-empty
      const optStr: (keyof FormState)[] = [
        'sr_no', 'date_of_birth', 'place_of_birth', 'blood_group',
        'religion', 'category', 'nationality', 'belongs_to', 'mark_of_identification',
        'student_aadhar_no', 'mobile', 'school_email', 'personal_email', 'photo_url', 'student_remarks',
        'father_name', 'father_mobile', 'father_email', 'father_occupation', 'father_occupation_details',
        'father_aadhar_no', 'father_aadhar_front', 'father_aadhar_back', 'father_photo_url', 'pan_no',
        'mother_name', 'mother_mobile', 'mother_email', 'mother_occupation', 'mother_occupation_details',
        'mother_aadhar_no', 'mother_aadhar_front', 'mother_aadhar_back', 'mother_photo_url',
        'guardian_name', 'guardian_mobile', 'guardian_relation', 'guardian_address', 'guardian_photo',
        'address_line1', 'address_line2', 'city', 'state', 'pincode', 'country',
        'pre_registration_no',
        'prev_school_name', 'prev_board', 'prev_class', 'prev_percentage', 'tc_no',
        'birth_certificate_no', 'birth_certificate',
        'student_aadhar_front', 'student_aadhar_back',
        'admission_form', 'affidavit', 'last_tc',
      ];
      for (const k of optStr) {
        const v = form[k];
        if (typeof v === 'string' && v) body[k] = v;
      }

      // Gender: lowercase
      if (form.gender) body.gender = form.gender.toLowerCase();

      // Boolean fields
      body.is_handicapped    = form.is_handicapped;
      body.is_pre_registered = form.is_pre_registered;

      if (user?.role === 'Super Admin' && form.school_id) {
        body.school_id = parseInt(form.school_id);
      }

      const res = await api.post('/students', body);
      const newStudentId = res.data.student.id;
      setEnr(res.data.student.enrollment_no);
      setNewId(newStudentId);

      // Assign transport if enrolled
      if (enrollTransport && transportSlabId) {
        try {
          await api.post('/fee/transport/assign', {
            student_id:   newStudentId,
            slab_id:      transportSlabId,
            session:      form.academic_year,
            pickup_point: transportPickup || undefined,
          });
        } catch {
          toast.error('Student created but transport assignment failed — assign from Transport Setup page');
        }
      }

      setSucc(true);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to create student');
    } finally {
      setSub(false);
    }
  };

  const tabHasError = (i: number) => {
    if (i === 0) return !!(errors.full_name || errors.class_id || errors.section_id);
    if (i === 5) return !!errors.academic_year;
    return false;
  };

  // ── Tab renderers ──────────────────────────────────────────────────────────

  const BasicTab = () => (
    <div className="space-y-6">
      <div className="flex justify-center">
        <ImgUpload value={form.photo_url} onChange={set('photo_url')} label="Student Photo" circular />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        <div className="sm:col-span-2">
          <Lbl req>Student Full Name</Lbl>
          <input
            className={errors.full_name ? iErr : iCls}
            value={form.full_name}
            onChange={f('full_name')}
            placeholder="e.g. Sunil Kumar Jangid"
          />
          {errors.full_name && <p className="text-xs text-red-500 mt-1">{errors.full_name}</p>}
        </div>
        <div>
          <Lbl>SR No</Lbl>
          <input className={iCls} value={form.sr_no} onChange={f('sr_no')} placeholder="Auto / manual" />
        </div>
        <div>
          <Lbl req>Class</Lbl>
          <select className={errors.class_id ? iErr : iCls} value={form.class_id} onChange={f('class_id')}>
            <option value="">Select class</option>
            {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {errors.class_id && <p className="text-xs text-red-500 mt-1">{errors.class_id}</p>}
        </div>
        <div>
          <Lbl req>Section</Lbl>
          <select
            className={errors.section_id ? iErr : iCls}
            value={form.section_id} onChange={f('section_id')}
            disabled={!form.class_id}
          >
            <option value="">Select section</option>
            {sections.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {errors.section_id && <p className="text-xs text-red-500 mt-1">{errors.section_id}</p>}
        </div>
        <div>
          <Lbl>Date of Birth</Lbl>
          <input type="date" className={iCls} value={form.date_of_birth} onChange={f('date_of_birth')} />
        </div>
        <div>
          <Lbl>Gender</Lbl>
          <select className={iCls} value={form.gender} onChange={f('gender')}>
            <option value="">Select</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div>
          <Lbl>Blood Group</Lbl>
          <select className={iCls} value={form.blood_group} onChange={f('blood_group')}>
            <option value="">Select</option>
            {BLOOD_GROUPS.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <div>
          <Lbl>Religion</Lbl>
          <SelectWithAdd
            value={form.religion}
            onChange={v => setF(p => ({ ...p, religion: v }))}
            defaultOptions={DEFAULT_RELIGIONS}
            storageKey="erp_religions"
            placeholder="Select religion"
          />
        </div>
        <div>
          <Lbl>Category</Lbl>
          <SelectWithAdd
            value={form.category}
            onChange={v => setF(p => ({ ...p, category: v }))}
            defaultOptions={DEFAULT_CATEGORIES}
            storageKey="erp_categories"
            placeholder="Select category"
          />
        </div>
        <div>
          <Lbl>Nationality</Lbl>
          <input className={iCls} value={form.nationality} onChange={f('nationality')} />
        </div>
        <div>
          <Lbl>Belongs To</Lbl>
          <input className={iCls} value={form.belongs_to} onChange={f('belongs_to')} placeholder="State / region" />
        </div>
        <div>
          <Lbl>Place of Birth</Lbl>
          <input className={iCls} value={form.place_of_birth} onChange={f('place_of_birth')} placeholder="City" />
        </div>
        <div>
          <Lbl>Mark of Identification</Lbl>
          <input className={iCls} value={form.mark_of_identification} onChange={f('mark_of_identification')} placeholder="e.g. Mole on left hand" />
        </div>
        <div>
          <Lbl>Student Aadhar No</Lbl>
          <input className={iCls} value={form.student_aadhar_no} onChange={f('student_aadhar_no')} placeholder="12-digit" maxLength={12} type="tel" />
        </div>
        <div>
          <Lbl>Student Phone No</Lbl>
          <input className={iCls} value={form.mobile} onChange={f('mobile')} placeholder="Mobile number" type="tel" />
        </div>
        <div>
          <Lbl>School Email</Lbl>
          <input className={iCls} value={form.school_email} onChange={f('school_email')} placeholder="school@domain.com" type="email" />
        </div>
        <div>
          <Lbl>Personal Email</Lbl>
          <input className={iCls} value={form.personal_email} onChange={f('personal_email')} placeholder="personal@email.com" type="email" />
        </div>
        <div className="flex items-center gap-3 pt-1">
          <Lbl>Handicapped</Lbl>
          <Toggle on={form.is_handicapped} onToggle={() => setF(p => ({ ...p, is_handicapped: !p.is_handicapped }))} />
          <span className="text-sm text-gray-500 dark:text-gray-400">{form.is_handicapped ? 'Yes' : 'No'}</span>
        </div>
        <div className="sm:col-span-2 lg:col-span-3 xl:col-span-4">
          <Lbl>Remarks</Lbl>
          <textarea className={iCls} value={form.student_remarks} onChange={f('student_remarks')} rows={2} placeholder="Any notes" />
        </div>
      </div>
    </div>
  );

  const FamilyTab = () => (
    <div className="space-y-8">
      {/* Father */}
      <div>
        <SectionHead title="Father's Information" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div><Lbl>Father Name</Lbl><input className={iCls} value={form.father_name} onChange={f('father_name')} placeholder="Full name" /></div>
          <div><Lbl>Father Mobile</Lbl><input className={iCls} value={form.father_mobile} onChange={f('father_mobile')} placeholder="Mobile" type="tel" /></div>
          <div><Lbl>Father Email</Lbl><input className={iCls} value={form.father_email} onChange={f('father_email')} placeholder="Email" type="email" /></div>
          <div>
            <Lbl>Occupation</Lbl>
            <select className={iCls} value={form.father_occupation} onChange={f('father_occupation')}>
              <option value="">Select</option>
              {OCCUPATIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
          {form.father_occupation === 'Other' && (
            <div><Lbl>Occupation Details</Lbl><input className={iCls} value={form.father_occupation_details} onChange={f('father_occupation_details')} placeholder="Specify" /></div>
          )}
          <div><Lbl>Father Aadhar No</Lbl><input className={iCls} value={form.father_aadhar_no} onChange={f('father_aadhar_no')} placeholder="12-digit" maxLength={12} type="tel" /></div>
          <div><Lbl>PAN No</Lbl><input className={iCls} value={form.pan_no} onChange={f('pan_no')} placeholder="ABCDE1234F" maxLength={10} /></div>
          <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-6">
            <ImgUpload value={form.father_photo_url} onChange={set('father_photo_url')} label="Father Photo" />
            <ImgUpload value={form.father_aadhar_front} onChange={set('father_aadhar_front')} label="Aadhar Front" />
            <ImgUpload value={form.father_aadhar_back} onChange={set('father_aadhar_back')} label="Aadhar Back" />
          </div>
        </div>
      </div>

      {/* Mother */}
      <div>
        <SectionHead title="Mother's Information" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div><Lbl>Mother Name</Lbl><input className={iCls} value={form.mother_name} onChange={f('mother_name')} placeholder="Full name" /></div>
          <div><Lbl>Mother Mobile</Lbl><input className={iCls} value={form.mother_mobile} onChange={f('mother_mobile')} placeholder="Mobile" type="tel" /></div>
          <div><Lbl>Mother Email</Lbl><input className={iCls} value={form.mother_email} onChange={f('mother_email')} placeholder="Email" type="email" /></div>
          <div>
            <Lbl>Occupation</Lbl>
            <select className={iCls} value={form.mother_occupation} onChange={f('mother_occupation')}>
              <option value="">Select</option>
              {OCCUPATIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
          {form.mother_occupation === 'Other' && (
            <div><Lbl>Occupation Details</Lbl><input className={iCls} value={form.mother_occupation_details} onChange={f('mother_occupation_details')} placeholder="Specify" /></div>
          )}
          <div><Lbl>Mother Aadhar No</Lbl><input className={iCls} value={form.mother_aadhar_no} onChange={f('mother_aadhar_no')} placeholder="12-digit" maxLength={12} type="tel" /></div>
          <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-6">
            <ImgUpload value={form.mother_photo_url} onChange={set('mother_photo_url')} label="Mother Photo" />
            <ImgUpload value={form.mother_aadhar_front} onChange={set('mother_aadhar_front')} label="Aadhar Front" />
            <ImgUpload value={form.mother_aadhar_back} onChange={set('mother_aadhar_back')} label="Aadhar Back" />
          </div>
        </div>
      </div>

      {/* Guardian */}
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-700 mb-4">
          <span className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">Guardian (Optional)</span>
          <Toggle on={form.show_guardian} onToggle={() => setF(p => ({ ...p, show_guardian: !p.show_guardian }))} />
        </div>
        {form.show_guardian && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div><Lbl>Guardian Name</Lbl><input className={iCls} value={form.guardian_name} onChange={f('guardian_name')} placeholder="Full name" /></div>
            <div><Lbl>Guardian Phone</Lbl><input className={iCls} value={form.guardian_mobile} onChange={f('guardian_mobile')} placeholder="Mobile" type="tel" /></div>
            <div><Lbl>Relation</Lbl><input className={iCls} value={form.guardian_relation} onChange={f('guardian_relation')} placeholder="e.g. Uncle" /></div>
            <div className="lg:col-span-2"><Lbl>Guardian Address</Lbl><textarea className={iCls} value={form.guardian_address} onChange={f('guardian_address')} rows={2} /></div>
            <div><ImgUpload value={form.guardian_photo} onChange={set('guardian_photo')} label="Guardian Photo" /></div>
          </div>
        )}
      </div>
    </div>
  );

  const AddressTab = () => (
    <div className="space-y-6">
      <div>
        <SectionHead title="Current Address" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2 lg:col-span-3"><Lbl>Address Line 1</Lbl><input className={iCls} value={form.address_line1} onChange={f('address_line1')} placeholder="House No, Street" /></div>
          <div className="sm:col-span-2 lg:col-span-3"><Lbl>Address Line 2</Lbl><input className={iCls} value={form.address_line2} onChange={f('address_line2')} placeholder="Area, Landmark" /></div>
          <div>
            <Lbl>State</Lbl>
            <select className={iCls} value={form.state} onChange={e => setF(p => ({ ...p, state: e.target.value, city: '' }))}>
              <option value="">Select state</option>
              {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <Lbl>City</Lbl>
            <CitySelect state={form.state} value={form.city} onChange={v => setF(p => ({ ...p, city: v }))} />
          </div>
          <div><Lbl>Pincode</Lbl><input className={iCls} value={form.pincode} onChange={f('pincode')} placeholder="6-digit" maxLength={6} type="tel" /></div>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-700 mb-4">
          <span className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">Permanent Address</span>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox" checked={form.same_address}
              onChange={e => setF(p => ({ ...p, same_address: e.target.checked }))}
              className="h-4 w-4 rounded accent-indigo-600"
            />
            <span className="text-sm text-gray-600 dark:text-gray-400">Same as current</span>
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2 lg:col-span-3">
            <Lbl>Address</Lbl>
            <input className={iCls} value={form.same_address ? form.address_line1 : form.perm_address} onChange={f('perm_address')} readOnly={form.same_address} placeholder="Permanent address" />
          </div>
          <div>
            <Lbl>State</Lbl>
            {form.same_address
              ? <input className={iCls} value={form.state} readOnly />
              : <select className={iCls} value={form.perm_state} onChange={e => setF(p => ({ ...p, perm_state: e.target.value, perm_city: '' }))}>
                  <option value="">Select state</option>
                  {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
            }
          </div>
          <div>
            <Lbl>City</Lbl>
            {form.same_address
              ? <input className={iCls} value={form.city} readOnly />
              : <CitySelect state={form.perm_state} value={form.perm_city} onChange={v => setF(p => ({ ...p, perm_city: v }))} />
            }
          </div>
          <div><Lbl>Pincode</Lbl><input className={iCls} value={form.same_address ? form.pincode : form.perm_pincode} onChange={f('perm_pincode')} readOnly={form.same_address} placeholder="6-digit" maxLength={6} type="tel" /></div>
        </div>
      </div>
    </div>
  );

  const PrevTab = () => (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Lbl>Pre-Registered</Lbl>
        <Toggle on={form.is_pre_registered} onToggle={() => setF(p => ({ ...p, is_pre_registered: !p.is_pre_registered }))} />
        <span className="text-sm text-gray-500 dark:text-gray-400">{form.is_pre_registered ? 'Yes' : 'No'}</span>
      </div>
      {form.is_pre_registered && (
        <div>
          <Lbl>Pre-Registration Receipt No</Lbl>
          <input className={iCls} value={form.pre_registration_no} onChange={f('pre_registration_no')} placeholder="Receipt number" />
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="sm:col-span-2 lg:col-span-3"><Lbl>Previous School Name</Lbl><input className={iCls} value={form.prev_school_name} onChange={f('prev_school_name')} placeholder="Full school name" /></div>
        <div><Lbl>Previous Board</Lbl><input className={iCls} value={form.prev_board} onChange={f('prev_board')} placeholder="e.g. CBSE, ICSE" /></div>
        <div><Lbl>Last Class Passed</Lbl><input className={iCls} value={form.prev_class} onChange={f('prev_class')} placeholder="e.g. Class 5" /></div>
        <div><Lbl>Percentage / Grade</Lbl><input className={iCls} value={form.prev_percentage} onChange={f('prev_percentage')} placeholder="e.g. 85% or A+" /></div>
        <div><Lbl>TC Number</Lbl><input className={iCls} value={form.tc_no} onChange={f('tc_no')} placeholder="Transfer Certificate No" /></div>
        <div><FileUp value={form.last_tc} onChange={set('last_tc')} label="Last TC (File)" /></div>
      </div>
    </div>
  );

  const DocsTab = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
      <div>
        <Lbl>Birth Certificate No</Lbl>
        <input className={iCls} value={form.birth_certificate_no} onChange={f('birth_certificate_no')} placeholder="Certificate number" />
      </div>
      <div><FileUp value={form.birth_certificate} onChange={set('birth_certificate')} label="Birth Certificate (File)" /></div>
      <div><ImgUpload value={form.student_aadhar_front} onChange={set('student_aadhar_front')} label="Student Aadhar — Front" /></div>
      <div><ImgUpload value={form.student_aadhar_back} onChange={set('student_aadhar_back')} label="Student Aadhar — Back" /></div>
      <div><FileUp value={form.admission_form} onChange={set('admission_form')} label="Admission Form (File)" /></div>
      <div><FileUp value={form.affidavit} onChange={set('affidavit')} label="Affidavit (File)" /></div>
    </div>
  );

  const OtherTab = () => (
    <div className="space-y-5">
      <div className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800 rounded-xl p-4">
        <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-300 mb-2">Enrollment Number Preview</p>
        {enrollPreview ? (
          <p className="text-2xl font-bold font-mono text-indigo-700 dark:text-indigo-200 tracking-wide">
            {enrollPreview}
          </p>
        ) : (
          <p className="text-sm text-indigo-400 dark:text-indigo-500 italic">
            Loading from school settings…
          </p>
        )}
        <p className="text-xs text-indigo-500 dark:text-indigo-400 mt-2">
          This will be auto-generated when student is admitted
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Lbl req>Academic Year</Lbl>
          <select className={errors.academic_year ? iErr : iCls} value={form.academic_year} onChange={f('academic_year')}>
            {ACADEMIC_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          {errors.academic_year && <p className="text-xs text-red-500 mt-1">{errors.academic_year}</p>}
        </div>
        <div>
          <Lbl>Admission Date</Lbl>
          <input type="date" className={iCls} value={form.admission_date} onChange={f('admission_date')} />
        </div>
        {user?.role === 'Super Admin' && (
          <div>
            <Lbl>School</Lbl>
            <select className={iCls} value={form.school_id} onChange={f('school_id')}>
              <option value="">Select school</option>
              {schools.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* Transport */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">Enrolled in Transport?</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Assign a distance slab for transport fee</p>
          </div>
          <Toggle on={enrollTransport} onToggle={() => { setEnrollTransport(v => !v); setTransportSlabId(''); setTransportPickup(''); }} />
        </div>
        {enrollTransport && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <Lbl req>Transport Slab</Lbl>
              {transportSlabs.length === 0 ? (
                <p className="text-xs text-amber-600 dark:text-amber-400 py-2">No active slabs for session {form.academic_year} — configure in Transport Setup</p>
              ) : (
                <select value={transportSlabId} onChange={e => setTransportSlabId(e.target.value)} className={iCls}>
                  <option value="">Select slab</option>
                  {transportSlabs.map(s => <option key={s.id} value={s.id}>{s.label} — ₹{Math.round(parseFloat(s.monthly_amount)).toLocaleString()}/mo</option>)}
                </select>
              )}
            </div>
            <div>
              <Lbl>Pickup Point</Lbl>
              <input value={transportPickup} onChange={e => setTransportPickup(e.target.value)} placeholder="e.g. Main Road Bus Stop" className={iCls} />
            </div>
          </div>
        )}
      </div>

      {/* Sports placeholder */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">Enrolled in Sports?</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Sports setup coming soon</p>
          </div>
          <Toggle on={false} onToggle={() => toast('Sports setup coming soon', { icon: '🏆' })} />
        </div>
      </div>

      <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700">
        <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-3">Form Summary</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5">
          {([
            ['Student Name',   form.full_name],
            ['Class',         classes.find(c => c.id.toString() === form.class_id)?.name],
            ['Section',       sections.find(s => s.id.toString() === form.section_id)?.name],
            ['Academic Year', form.academic_year],
            ['SR No',         form.sr_no],
            ['Gender',        form.gender],
            ['Date of Birth', form.date_of_birth],
            ['Blood Group',   form.blood_group],
            ['Religion',      form.religion],
            ['Category',      form.category],
            ['Mobile',        form.mobile],
            ['School Email',  form.school_email],
            ['Father Name',   form.father_name],
            ['Father Mobile', form.father_mobile],
            ['Mother Name',   form.mother_name],
            ['Mother Mobile', form.mother_mobile],
            ['Current Address', [form.address_line1, form.city, form.state, form.pincode].filter(Boolean).join(', ')],
            ['Prev School',   form.prev_school_name],
            ['TC No',         form.tc_no],
            ['Admission Date',form.admission_date],
          ] as [string, string | undefined][]).filter(([, v]) => v).map(([label, val]) => (
            <div key={label} className="flex gap-2 text-sm">
              <span className="text-gray-400 dark:text-gray-500 w-36 flex-shrink-0 truncate">{label}:</span>
              <span className="text-gray-900 dark:text-white font-medium truncate">{val}</span>
            </div>
          ))}
          {![...([
            form.full_name, form.class_id, form.section_id, form.academic_year,
            form.sr_no, form.gender, form.date_of_birth, form.blood_group,
            form.religion, form.category, form.mobile, form.school_email,
            form.father_name, form.father_mobile, form.mother_name, form.mother_mobile,
            form.address_line1, form.prev_school_name, form.tc_no, form.admission_date,
          ])].some(Boolean) && (
            <p className="sm:col-span-2 text-sm text-gray-400 dark:text-gray-500 italic">No data filled yet — go back and fill in the tabs.</p>
          )}
        </div>
      </div>
    </div>
  );

  const CONTENT = [BasicTab, FamilyTab, AddressTab, PrevTab, DocsTab, OtherTab];

  return (
    <div className="space-y-5">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => router.push('/dashboard/students')}
          className="p-2 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">New Student Admission</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Tab {tab + 1} of {TABS.length} — {TABS[tab].label}
          </p>
        </div>
      </div>

      {/* Tab bar */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-1.5">
        <div className="flex gap-1 flex-wrap">
          {TABS.map((t, i) => (
            <button
              key={i}
              onClick={() => setTab(i)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all flex-1 justify-center min-w-[100px] ${
                tab === i
                  ? 'text-white shadow-sm'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
              }`}
              style={tab === i ? { background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' } : {}}
            >
              {tabHasError(i) && <span className="h-2 w-2 rounded-full bg-red-500 flex-shrink-0" />}
              <span className="hidden sm:inline">{t.label}</span>
              <span className="sm:hidden">{i + 1}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 p-6">
        {CONTENT[tab]()}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between pb-6">
        <button
          onClick={() => setTab(t => Math.max(0, t - 1))}
          disabled={tab === 0}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300
            border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800
            disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="h-4 w-4" /> Previous
        </button>

        {tab < TABS.length - 1 ? (
          <button
            onClick={() => setTab(t => t + 1)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white hover:opacity-90 transition-all"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-medium text-white hover:opacity-90 disabled:opacity-60 transition-all"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {submitting ? 'Submitting…' : 'Submit Admission'}
          </button>
        )}
      </div>

      {/* Success modal */}
      {success && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-sm shadow-2xl p-8 text-center">
            <div className="h-16 w-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto mb-4">
              <Check className="h-8 w-8 text-green-600 dark:text-green-400" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-1">Admission Complete!</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Student registered successfully</p>
            <div className="bg-indigo-50 dark:bg-indigo-900/30 rounded-xl px-4 py-3 mb-6">
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">Enrollment Number</p>
              <p className="text-2xl font-bold text-indigo-700 dark:text-indigo-300 font-mono mt-1">{enrollment}</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => router.push('/dashboard/students')}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                Back to List
              </button>
              <button
                onClick={() => newId && router.push(`/dashboard/students/${newId}`)}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white hover:opacity-90 transition-all"
                style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
              >
                View Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

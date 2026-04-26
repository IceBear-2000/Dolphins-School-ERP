'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import {
  Search, X, Loader2, Printer, Eye,
  LayoutGrid, List, CheckSquare, Square,
  ChevronDown, Settings2, CreditCard,
  GraduationCap, ChevronLeft, ChevronRight,
  Sliders,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

// ─── Types ──────────────────────────────────────────────────────────────────────

interface Student {
  id: number;
  first_name: string;
  last_name: string;
  enrollment_no: string;
  sr_no: string;
  class_name: string;
  class_id: number;
  section_name: string;
  section_id: number;
  gender: string;
  blood_group: string;
  father_name: string;
  father_mobile: string;
  mother_name: string;
  mother_mobile: string;
  mobile: string;
  address_line1: string;
  photo: string;
  academic_year: string;
  school_name: string;
}

interface ClassItem { id: number; name: string; display_order: number; }
interface SectionItem { id: number; name: string; class_id: number; }

interface SchoolInfo {
  name: string;
  address: string;
  city: string;
  state: string;
  contact_number: string;
  logo_url: string;
  principal_name: string;
  affiliation_board: string;
}

interface CardSettings {
  bgColor: string;
  headerColor: string;
  textColor: string;
  accentColor: string;
  showBloodGroup: boolean;
  showMobile: boolean;
  showAddress: boolean;
  showQr: boolean;
  printSide: 'both' | 'front' | 'back';
}

// ─── Helpers ────────────────────────────────────────────────────────────────────

function getDefaultYear() {
  const now = new Date();
  const sy  = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${sy}-${String(sy + 1).slice(2)}`;
}

const ACADEMIC_YEARS = Array.from({ length: 8 }, (_, i) => {
  const sy = 2022 + i;
  return `${sy}-${String(sy + 1).slice(2)}`;
});

const DEFAULT_SETTINGS: CardSettings = {
  bgColor:      '#ffffff',
  headerColor:  '#4f46e5',
  textColor:    '#1f2937',
  accentColor:  '#4f46e5',
  showBloodGroup: true,
  showMobile:     true,
  showAddress:    true,
  showQr:         true,
  printSide:    'both',
};

function Avatar({ photo, first, last, size = 'md' }: { photo?: string; first: string; last?: string; size?: 'sm' | 'md' | 'lg' }) {
  const initials = `${first?.[0] || ''}${last?.[0] || ''}`.toUpperCase() || '?';
  const palette  = ['#4f46e5', '#7c3aed', '#0891b2', '#059669', '#d97706', '#dc2626'];
  const bg       = palette[(first?.charCodeAt(0) || 0) % palette.length];
  const sz = size === 'sm' ? 'h-8 w-8 text-xs' : size === 'lg' ? 'h-16 w-16 text-xl' : 'h-10 w-10 text-sm';
  if (photo) return <img src={photo} alt={first} className={`${sz} rounded-full object-cover flex-shrink-0`} />;
  return (
    <div className={`${sz} rounded-full flex items-center justify-center flex-shrink-0 text-white font-bold`} style={{ background: bg }}>
      {initials}
    </div>
  );
}

// ─── Simple QR placeholder (real QR needs a lib; this shows enrollment as styled box) ──

function QrPlaceholder({ value, size = 48 }: { value: string; size?: number }) {
  return (
    <div
      style={{ width: size, height: size, fontSize: 5, wordBreak: 'break-all', lineHeight: 1.2 }}
      className="border border-current flex items-center justify-center text-center p-0.5 font-mono opacity-70"
    >
      {value}
    </div>
  );
}

// ─── Print styles ────────────────────────────────────────────────────────────────

const PRINT_CSS = `
@media print {
  @page { size: auto; margin: 5mm; }
  body > * { display: none !important; }
  #id-card-print-root { display: block !important; position: fixed; inset: 0; background: white; overflow: auto; }
  #id-card-print-root .no-print { display: none !important; }
}
@media screen {
  #id-card-print-root { display: none; }
}
`;

// ─── ID Card front face ──────────────────────────────────────────────────────────

function IDCardFront({ student, school, settings }: {
  student: Student;
  school: SchoolInfo | null;
  settings: CardSettings;
}) {
  const schoolName    = school?.name    || student.school_name || 'School Name';
  const schoolAddress = school ? `${school.address || ''} ${school.city || ''} ${school.state || ''}`.trim() : '';
  const logoUrl       = school?.logo_url;
  const principal     = school?.principal_name || 'Principal';

  return (
    <div
      style={{
        width: '85.6mm', height: '54mm',
        background: settings.bgColor,
        color: settings.textColor,
        fontFamily: 'Arial, sans-serif',
        border: '1px solid #d1d5db',
        borderRadius: '4mm',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        pageBreakInside: 'avoid',
      }}
    >
      {/* Header strip */}
      <div style={{ background: settings.headerColor, padding: '2mm 3mm', display: 'flex', alignItems: 'center', gap: '2mm', flexShrink: 0 }}>
        {logoUrl ? (
          <img src={logoUrl} alt="logo" style={{ height: '7mm', width: '7mm', objectFit: 'contain', borderRadius: '1mm', background: 'white' }} />
        ) : (
          <div style={{ height: '7mm', width: '7mm', background: 'rgba(255,255,255,0.2)', borderRadius: '1mm', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ color: 'white', fontSize: '5pt', fontWeight: 'bold' }}>SCH</span>
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ color: 'white', fontWeight: 'bold', fontSize: '6.5pt', textTransform: 'uppercase', letterSpacing: '0.3pt', lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {schoolName}
          </div>
          {schoolAddress && (
            <div style={{ color: 'rgba(255,255,255,0.85)', fontSize: '4.5pt', marginTop: '0.5mm', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {schoolAddress}
            </div>
          )}
        </div>
        <div style={{ color: 'rgba(255,255,255,0.9)', fontSize: '4pt', textAlign: 'right', flexShrink: 0 }}>
          <div style={{ fontWeight: 'bold' }}>ID CARD</div>
          <div>{student.academic_year}</div>
        </div>
      </div>

      {/* Body */}
      <div style={{ flex: 1, display: 'flex', gap: '2mm', padding: '2mm 3mm', minHeight: 0 }}>
        {/* Photo */}
        <div style={{ flexShrink: 0 }}>
          {student.photo ? (
            <img
              src={student.photo}
              alt={student.first_name}
              style={{ width: '14mm', height: '17mm', objectFit: 'cover', borderRadius: '1.5mm', border: `1.5px solid ${settings.headerColor}` }}
            />
          ) : (
            <div style={{
              width: '14mm', height: '17mm', borderRadius: '1.5mm',
              background: settings.headerColor,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'white', fontWeight: 'bold', fontSize: '10pt',
            }}>
              {`${student.first_name?.[0] || ''}${student.last_name?.[0] || ''}`}
            </div>
          )}
          {/* Gender badge */}
          <div style={{
            marginTop: '1mm', textAlign: 'center', fontSize: '4.5pt',
            background: student.gender === 'male' ? '#dbeafe' : student.gender === 'female' ? '#fce7f3' : '#f3f4f6',
            color: student.gender === 'male' ? '#1d4ed8' : student.gender === 'female' ? '#be185d' : '#6b7280',
            borderRadius: '1mm', padding: '0.5mm',
          }}>
            {student.gender ? student.gender.charAt(0).toUpperCase() + student.gender.slice(1) : '—'}
          </div>
        </div>

        {/* Info */}
        <div style={{ flex: 1, fontSize: '5pt', lineHeight: 1.5, minWidth: 0 }}>
          <div style={{ fontWeight: 'bold', fontSize: '6.5pt', marginBottom: '1mm', color: settings.headerColor, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {student.first_name} {student.last_name}
          </div>
          {[
            { label: 'Class',    value: `${student.class_name}${student.section_name ? ' – ' + student.section_name : ''}` },
            { label: 'Enroll',  value: student.enrollment_no },
            settings.showBloodGroup ? { label: 'Blood',   value: student.blood_group || '—' } : null,
            settings.showMobile     ? { label: 'Mobile',  value: student.mobile || student.father_mobile || '—' } : null,
          ].filter(Boolean).map(row => row && (
            <div key={row.label} style={{ display: 'flex', gap: '1mm' }}>
              <span style={{ color: '#6b7280', minWidth: '10mm', flexShrink: 0 }}>{row.label}:</span>
              <span style={{ fontWeight: '500', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Footer strip */}
      <div style={{
        borderTop: `1px solid ${settings.headerColor}`,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '1mm 3mm',
        flexShrink: 0,
        background: 'rgba(0,0,0,0.02)',
      }}>
        {settings.showQr ? (
          <QrPlaceholder value={student.enrollment_no} size={28} />
        ) : (
          <div style={{ fontSize: '4.5pt', color: '#9ca3af' }}>SR: {student.sr_no || '—'}</div>
        )}
        <div style={{ textAlign: 'right', fontSize: '4pt', color: '#6b7280' }}>
          <div style={{ borderTop: `0.5px solid ${settings.headerColor}`, paddingTop: '1mm', minWidth: '18mm' }}>
            {principal}
          </div>
          <div style={{ color: settings.headerColor, fontSize: '3.5pt' }}>Principal</div>
        </div>
      </div>
    </div>
  );
}

// ─── ID Card back face ───────────────────────────────────────────────────────────

function IDCardBack({ student, school, settings }: {
  student: Student;
  school: SchoolInfo | null;
  settings: CardSettings;
}) {
  const schoolName    = school?.name    || student.school_name || 'School Name';
  const schoolContact = school?.contact_number || '';
  const schoolAddress = school ? `${school.address || ''} ${school.city || ''}`.trim() : '';

  return (
    <div
      style={{
        width: '85.6mm', height: '54mm',
        background: settings.bgColor,
        color: settings.textColor,
        fontFamily: 'Arial, sans-serif',
        border: '1px solid #d1d5db',
        borderRadius: '4mm',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        pageBreakInside: 'avoid',
      }}
    >
      {/* Header */}
      <div style={{ background: settings.headerColor, padding: '1.5mm 3mm', flexShrink: 0 }}>
        <div style={{ color: 'white', fontSize: '5pt', fontWeight: 'bold', textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.3pt' }}>
          If found, please return to
        </div>
      </div>

      {/* Body */}
      <div style={{ flex: 1, padding: '2mm 3mm', fontSize: '5pt', lineHeight: 1.7 }}>
        <div style={{ fontWeight: 'bold', fontSize: '5.5pt', marginBottom: '1mm', color: settings.headerColor }}>
          {student.first_name} {student.last_name}
        </div>
        <div style={{ display: 'flex', gap: '1mm' }}>
          <span style={{ color: '#6b7280', minWidth: '10mm', flexShrink: 0 }}>Father:</span>
          <span>{student.father_name || '—'}{student.father_mobile ? ` — ${student.father_mobile}` : ''}</span>
        </div>
        <div style={{ display: 'flex', gap: '1mm' }}>
          <span style={{ color: '#6b7280', minWidth: '10mm', flexShrink: 0 }}>Mother:</span>
          <span>{student.mother_name || '—'}{student.mother_mobile ? ` — ${student.mother_mobile}` : ''}</span>
        </div>
        {settings.showAddress && student.address_line1 && (
          <div style={{ display: 'flex', gap: '1mm' }}>
            <span style={{ color: '#6b7280', minWidth: '10mm', flexShrink: 0 }}>Address:</span>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{student.address_line1}</span>
          </div>
        )}
      </div>

      {/* School footer */}
      <div style={{
        borderTop: `2px solid ${settings.headerColor}`,
        padding: '1.5mm 3mm',
        background: settings.headerColor,
        flexShrink: 0,
      }}>
        <div style={{ color: 'white', fontWeight: 'bold', fontSize: '5.5pt' }}>{schoolName}</div>
        {schoolContact && <div style={{ color: 'rgba(255,255,255,0.85)', fontSize: '4.5pt' }}>Ph: {schoolContact} {schoolAddress ? '| ' + schoolAddress : ''}</div>}
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────────

export default function IDCardsPage() {
  const [students,    setStudents]    = useState<Student[]>([]);
  const [classes,     setClasses]     = useState<ClassItem[]>([]);
  const [sections,    setSections]    = useState<SectionItem[]>([]);
  const [loading,     setLoading]     = useState(false);
  const [school,      setSchool]      = useState<SchoolInfo | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  // filters
  const [search,   setSearch]   = useState('');
  const [classId,  setClassId]  = useState('');
  const [sectionId,setSectionId]= useState('');
  const [year,     setYear]     = useState('');
  const [page,     setPage]     = useState(1);
  const PER_PAGE = 24;

  // view
  const [viewMode,      setViewMode]      = useState<'grid' | 'list'>('grid');
  const [selectedIds,   setSelectedIds]   = useState<Set<number>>(new Set());
  const [showSettings,  setShowSettings]  = useState(false);
  const [settings,      setSettings]      = useState<CardSettings>(DEFAULT_SETTINGS);

  // preview modal
  const [previewStudent, setPreviewStudent] = useState<Student | null>(null);

  const searchTimer    = useRef<NodeJS.Timeout>();
  const filterMounted  = useRef(false);
  const searchMounted  = useRef(false);
  const printRootRef   = useRef<HTMLDivElement>(null);

  // inject print CSS once
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = PRINT_CSS;
    document.head.appendChild(style);
    return () => { document.head.removeChild(style); };
  }, []);

  // init
  useEffect(() => {
    const u = getUser();
    setCurrentUser(u);
    fetchClasses();
    if (u?.school_id) fetchSchool(u.school_id);
    fetchStudents(1);
  }, []); // eslint-disable-line

  // filter change (non-search)
  useEffect(() => {
    if (!filterMounted.current) { filterMounted.current = true; return; }
    fetchStudents(1);
  }, [classId, sectionId, year]); // eslint-disable-line

  // search debounce
  useEffect(() => {
    if (!searchMounted.current) { searchMounted.current = true; return; }
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => fetchStudents(1), 500);
    return () => clearTimeout(searchTimer.current);
  }, [search]); // eslint-disable-line

  const fetchClasses = async () => {
    try {
      const res = await api.get('/classes');
      setClasses(res.data.classes ?? []);
    } catch { /* silent */ }
  };

  const fetchSections = async (cid: string) => {
    if (!cid) { setSections([]); return; }
    try {
      const res = await api.get('/classes/sections', { params: { class_id: cid } });
      setSections(res.data.sections ?? []);
    } catch { setSections([]); }
  };

  const fetchSchool = async (id: number) => {
    try {
      const res = await api.get(`/schools/${id}`);
      setSchool(res.data.school);
    } catch { /* non-critical — use student.school_name fallback */ }
  };

  const fetchStudents = async (p: number) => {
    setLoading(true);
    setPage(p);
    setSelectedIds(new Set());
    try {
      const params: Record<string, any> = { page: p, limit: PER_PAGE };
      if (search)    params.search        = search;
      if (classId)   params.class_id      = classId;
      if (sectionId) params.section_id    = sectionId;
      if (year)      params.academic_year = year;
      const res = await api.get('/students', { params });
      setStudents(res.data.students ?? []);
    } catch {
      toast.error('Failed to load students');
    } finally {
      setLoading(false);
    }
  };

  // ── selection ──────────────────────────────────────────────────────────────

  const toggleAll = () => {
    if (selectedIds.size === students.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(students.map(s => s.id)));
    }
  };

  const toggleOne = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  // ── print ──────────────────────────────────────────────────────────────────

  const buildPrintContent = (studentsArr: Student[]) => {
    const root = document.getElementById('id-card-print-root');
    if (!root) return;

    // Generate inline HTML for cards
    const cardsHTML = studentsArr.map(s => {
      const frontId = `front-${s.id}`;
      const backId  = `back-${s.id}`;
      return `
        <div style="display:inline-block;margin:3mm;vertical-align:top;">
          ${settings.printSide !== 'back'  ? `<div id="${frontId}"></div>` : ''}
          ${settings.printSide !== 'front' ? `<div id="${backId}" style="margin-top:2mm;"></div>` : ''}
        </div>`;
    }).join('');

    root.innerHTML = `<div style="padding:5mm;background:white;">${cardsHTML}</div>`;

    // We use React portals approach via DOM manipulation isn't ideal;
    // instead we'll show a dedicated print view using window.print()
    // The actual rendering is done via the hidden #id-card-print-root div
    // which is populated by renderPrintCards
  };

  const handlePrint = (studentsArr: Student[]) => {
    if (studentsArr.length === 0) {
      toast.error('No students selected');
      return;
    }

    const root = document.getElementById('id-card-print-root');
    if (!root) return;

    // Clear previous
    root.innerHTML = '';
    root.style.cssText = 'background:white;padding:5mm;display:block;';

    studentsArr.forEach(s => {
      const wrapper = document.createElement('div');
      wrapper.style.cssText = 'display:inline-block;margin:3mm;vertical-align:top;';

      if (settings.printSide !== 'back') {
        const frontEl = renderCardToDOM(s, 'front');
        wrapper.appendChild(frontEl);
      }
      if (settings.printSide !== 'front') {
        const backEl = renderCardToDOM(s, 'back');
        if (settings.printSide === 'both') {
          backEl.style.marginTop = '2mm';
        }
        wrapper.appendChild(backEl);
      }
      root.appendChild(wrapper);
    });

    setTimeout(() => {
      window.print();
      // cleanup after print dialog
      setTimeout(() => { root.innerHTML = ''; root.style.display = 'none'; }, 1000);
    }, 100);
  };

  const renderCardToDOM = (s: Student, side: 'front' | 'back'): HTMLElement => {
    const schoolName    = school?.name    || s.school_name || 'School Name';
    const schoolAddress = school ? `${school.address || ''} ${school.city || ''}`.trim() : '';
    const logoUrl       = school?.logo_url || '';
    const principal     = school?.principal_name || 'Principal';
    const contact       = school?.contact_number || '';

    const card = document.createElement('div');
    card.style.cssText = `
      width:85.6mm;height:54mm;background:${settings.bgColor};color:${settings.textColor};
      font-family:Arial,sans-serif;border:1px solid #d1d5db;border-radius:4mm;
      overflow:hidden;display:flex;flex-direction:column;box-sizing:border-box;
      page-break-inside:avoid;
    `;

    if (side === 'front') {
      card.innerHTML = `
        <div style="background:${settings.headerColor};padding:2mm 3mm;display:flex;align-items:center;gap:2mm;flex-shrink:0;">
          ${logoUrl ? `<img src="${logoUrl}" style="height:7mm;width:7mm;object-fit:contain;border-radius:1mm;background:white;" />` :
            `<div style="height:7mm;width:7mm;background:rgba(255,255,255,0.2);border-radius:1mm;display:flex;align-items:center;justify-content:center;"><span style="color:white;font-size:5pt;font-weight:bold;">SCH</span></div>`
          }
          <div style="flex:1;min-width:0;">
            <div style="color:white;font-weight:bold;font-size:6.5pt;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${schoolName}</div>
            ${schoolAddress ? `<div style="color:rgba(255,255,255,0.85);font-size:4.5pt;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${schoolAddress}</div>` : ''}
          </div>
          <div style="color:rgba(255,255,255,0.9);font-size:4pt;text-align:right;flex-shrink:0;">
            <div style="font-weight:bold;">ID CARD</div>
            <div>${s.academic_year}</div>
          </div>
        </div>
        <div style="flex:1;display:flex;gap:2mm;padding:2mm 3mm;min-height:0;">
          <div style="flex-shrink:0;">
            ${s.photo
              ? `<img src="${s.photo}" style="width:14mm;height:17mm;object-fit:cover;border-radius:1.5mm;border:1.5px solid ${settings.headerColor};" />`
              : `<div style="width:14mm;height:17mm;border-radius:1.5mm;background:${settings.headerColor};display:flex;align-items:center;justify-content:center;color:white;font-weight:bold;font-size:10pt;">${(s.first_name?.[0]||'') + (s.last_name?.[0]||'')}</div>`
            }
            <div style="margin-top:1mm;text-align:center;font-size:4.5pt;background:${s.gender==='male'?'#dbeafe':s.gender==='female'?'#fce7f3':'#f3f4f6'};color:${s.gender==='male'?'#1d4ed8':s.gender==='female'?'#be185d':'#6b7280'};border-radius:1mm;padding:0.5mm;">
              ${s.gender ? s.gender.charAt(0).toUpperCase() + s.gender.slice(1) : '—'}
            </div>
          </div>
          <div style="flex:1;font-size:5pt;line-height:1.5;min-width:0;">
            <div style="font-weight:bold;font-size:6.5pt;margin-bottom:1mm;color:${settings.headerColor};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.first_name} ${s.last_name}</div>
            <div style="display:flex;gap:1mm;"><span style="color:#6b7280;min-width:10mm;flex-shrink:0;">Class:</span><span style="font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${s.class_name}${s.section_name ? ' – ' + s.section_name : ''}</span></div>
            <div style="display:flex;gap:1mm;"><span style="color:#6b7280;min-width:10mm;flex-shrink:0;">Enroll:</span><span style="font-weight:500;">${s.enrollment_no}</span></div>
            ${settings.showBloodGroup ? `<div style="display:flex;gap:1mm;"><span style="color:#6b7280;min-width:10mm;flex-shrink:0;">Blood:</span><span style="font-weight:500;">${s.blood_group || '—'}</span></div>` : ''}
            ${settings.showMobile     ? `<div style="display:flex;gap:1mm;"><span style="color:#6b7280;min-width:10mm;flex-shrink:0;">Mobile:</span><span style="font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${s.mobile || s.father_mobile || '—'}</span></div>` : ''}
          </div>
        </div>
        <div style="border-top:1px solid ${settings.headerColor};display:flex;align-items:center;justify-content:space-between;padding:1mm 3mm;flex-shrink:0;background:rgba(0,0,0,0.02);">
          ${settings.showQr
            ? `<div style="width:28px;height:28px;border:1px solid currentColor;display:flex;align-items:center;justify-content:center;font-size:4px;word-break:break-all;text-align:center;padding:1px;font-family:monospace;opacity:0.7;">${s.enrollment_no}</div>`
            : `<div style="font-size:4.5pt;color:#9ca3af;">SR: ${s.sr_no || '—'}</div>`
          }
          <div style="text-align:right;font-size:4pt;color:#6b7280;">
            <div style="border-top:0.5px solid ${settings.headerColor};padding-top:1mm;min-width:18mm;">${principal}</div>
            <div style="color:${settings.headerColor};font-size:3.5pt;">Principal</div>
          </div>
        </div>
      `;
    } else {
      card.innerHTML = `
        <div style="background:${settings.headerColor};padding:1.5mm 3mm;flex-shrink:0;">
          <div style="color:white;font-size:5pt;font-weight:bold;text-align:center;text-transform:uppercase;letter-spacing:0.3pt;">If found, please return to</div>
        </div>
        <div style="flex:1;padding:2mm 3mm;font-size:5pt;line-height:1.7;">
          <div style="font-weight:bold;font-size:5.5pt;margin-bottom:1mm;color:${settings.headerColor};">${s.first_name} ${s.last_name}</div>
          <div style="display:flex;gap:1mm;"><span style="color:#6b7280;min-width:10mm;flex-shrink:0;">Father:</span><span>${s.father_name || '—'}${s.father_mobile ? ' — ' + s.father_mobile : ''}</span></div>
          <div style="display:flex;gap:1mm;"><span style="color:#6b7280;min-width:10mm;flex-shrink:0;">Mother:</span><span>${s.mother_name || '—'}${s.mother_mobile ? ' — ' + s.mother_mobile : ''}</span></div>
          ${settings.showAddress && s.address_line1 ? `<div style="display:flex;gap:1mm;"><span style="color:#6b7280;min-width:10mm;flex-shrink:0;">Address:</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${s.address_line1}</span></div>` : ''}
        </div>
        <div style="border-top:2px solid ${settings.headerColor};padding:1.5mm 3mm;background:${settings.headerColor};flex-shrink:0;">
          <div style="color:white;font-weight:bold;font-size:5.5pt;">${schoolName}</div>
          ${contact ? `<div style="color:rgba(255,255,255,0.85);font-size:4.5pt;">Ph: ${contact}${schoolAddress ? ' | ' + schoolAddress : ''}</div>` : ''}
        </div>
      `;
    }

    return card;
  };

  // ── derived ────────────────────────────────────────────────────────────────

  const allChecked  = students.length > 0 && selectedIds.size === students.length;
  const someChecked = selectedIds.size > 0 && !allChecked;
  const selectedStudents = students.filter(s => selectedIds.has(s.id));

  // ─── render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />

      {/* Hidden print root — populated by handlePrint() */}
      <div id="id-card-print-root" style={{ display: 'none' }} />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">ID Cards</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Generate and print student ID cards</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowSettings(s => !s)}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold border transition-colors ${
              showSettings
                ? 'border-indigo-300 dark:border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400'
                : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
            }`}
          >
            <Sliders className="h-4 w-4" /> Customize
          </button>
          <button
            onClick={() => handlePrint(students)}
            disabled={students.length === 0}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 transition-colors"
          >
            <Printer className="h-4 w-4" /> Print All
          </button>
          <button
            onClick={() => handlePrint(selectedStudents)}
            disabled={selectedIds.size === 0}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40 transition-all hover:opacity-90"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
          >
            <Printer className="h-4 w-4" />
            Print Selected {selectedIds.size > 0 && `(${selectedIds.size})`}
          </button>
        </div>
      </div>

      {/* Customization Panel */}
      {showSettings && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <Settings2 className="h-4 w-4 text-indigo-500" />
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Card Customization</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {/* Colors */}
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">Header Color</label>
              <div className="flex items-center gap-2">
                <input type="color" value={settings.headerColor} onChange={e => setSettings(s => ({ ...s, headerColor: e.target.value }))}
                  className="h-8 w-14 rounded cursor-pointer border border-gray-200 dark:border-gray-700 bg-transparent" />
                <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">{settings.headerColor}</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">Background</label>
              <div className="flex items-center gap-2">
                <input type="color" value={settings.bgColor} onChange={e => setSettings(s => ({ ...s, bgColor: e.target.value }))}
                  className="h-8 w-14 rounded cursor-pointer border border-gray-200 dark:border-gray-700 bg-transparent" />
                <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">{settings.bgColor}</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">Text Color</label>
              <div className="flex items-center gap-2">
                <input type="color" value={settings.textColor} onChange={e => setSettings(s => ({ ...s, textColor: e.target.value }))}
                  className="h-8 w-14 rounded cursor-pointer border border-gray-200 dark:border-gray-700 bg-transparent" />
                <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">{settings.textColor}</span>
              </div>
            </div>

            {/* Print side */}
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">Print Side</label>
              <select
                value={settings.printSide}
                onChange={e => setSettings(s => ({ ...s, printSide: e.target.value as any }))}
                className="w-full px-2 py-1.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="both">Both Sides</option>
                <option value="front">Front Only</option>
                <option value="back">Back Only</option>
              </select>
            </div>

            {/* Toggle fields */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">Show Fields</label>
              {([
                { key: 'showBloodGroup', label: 'Blood Group' },
                { key: 'showMobile',     label: 'Mobile' },
                { key: 'showAddress',    label: 'Address (Back)' },
                { key: 'showQr',         label: 'QR Code' },
              ] as { key: keyof CardSettings; label: string }[]).map(({ key, label }) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer">
                  <div
                    onClick={() => setSettings(s => ({ ...s, [key]: !s[key] }))}
                    className={`h-4 w-7 rounded-full transition-colors flex-shrink-0 cursor-pointer ${settings[key] ? 'bg-indigo-500' : 'bg-gray-200 dark:bg-gray-700'}`}
                  >
                    <div className={`h-3 w-3 bg-white rounded-full shadow transform transition-transform mt-0.5 ${settings[key] ? 'translate-x-3.5' : 'translate-x-0.5'}`} />
                  </div>
                  <span className="text-xs text-gray-600 dark:text-gray-400">{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Reset */}
          <div className="mt-4 flex justify-end">
            <button
              onClick={() => setSettings(DEFAULT_SETTINGS)}
              className="text-xs text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              Reset to defaults
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm p-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name or enrollment..."
              className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2">
                <X className="h-4 w-4 text-gray-400 hover:text-gray-600" />
              </button>
            )}
          </div>

          {/* Class */}
          <select
            value={classId}
            onChange={e => { setClassId(e.target.value); setSectionId(''); fetchSections(e.target.value); }}
            className="px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Classes</option>
            {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>

          {/* Section */}
          <select
            value={sectionId}
            onChange={e => setSectionId(e.target.value)}
            disabled={!classId || sections.length === 0}
            className="px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
          >
            <option value="">All Sections</option>
            {sections.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>

          {/* Year */}
          <select
            value={year}
            onChange={e => setYear(e.target.value)}
            className="px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Years</option>
            {ACADEMIC_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>

          {/* View toggle */}
          <div className="flex items-center gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-xl ml-auto">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-white dark:bg-gray-700 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-gray-400 dark:text-gray-500'}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === 'list' ? 'bg-white dark:bg-gray-700 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-gray-400 dark:text-gray-500'}`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Selection bar */}
        {students.length > 0 && (
          <div className="flex items-center gap-3 mt-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            <button onClick={toggleAll} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
              {allChecked
                ? <CheckSquare className="h-4 w-4 text-indigo-600" />
                : someChecked
                  ? <div className="h-4 w-4 rounded border-2 border-indigo-500 flex items-center justify-center">
                      <div className="h-1.5 w-1.5 bg-indigo-500 rounded-sm" />
                    </div>
                  : <Square className="h-4 w-4" />
              }
              {allChecked ? 'Deselect All' : 'Select All'}
            </button>
            {selectedIds.size > 0 && (
              <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                {selectedIds.size} of {students.length} selected
              </span>
            )}
          </div>
        )}
      </div>

      {/* Students grid / list */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
        </div>
      ) : students.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm flex flex-col items-center justify-center py-20 text-center">
          <CreditCard className="h-10 w-10 text-gray-200 dark:text-gray-700 mb-3" />
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">No students found</p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Try adjusting your filters</p>
        </div>
      ) : viewMode === 'grid' ? (
        /* ── GRID VIEW ── */
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {students.map(s => (
            <div
              key={s.id}
              onClick={() => toggleOne(s.id)}
              className={`relative bg-white dark:bg-gray-900 rounded-2xl border-2 p-4 flex flex-col items-center gap-2 cursor-pointer transition-all hover:shadow-md ${
                selectedIds.has(s.id)
                  ? 'border-indigo-500 shadow-indigo-100 dark:shadow-indigo-900/20 shadow-md'
                  : 'border-gray-100 dark:border-gray-800 hover:border-indigo-200 dark:hover:border-indigo-800'
              }`}
            >
              {/* Checkbox */}
              <div className="absolute top-2.5 left-2.5">
                {selectedIds.has(s.id)
                  ? <CheckSquare className="h-4 w-4 text-indigo-600" />
                  : <Square className="h-4 w-4 text-gray-300 dark:text-gray-600" />
                }
              </div>

              <Avatar photo={s.photo} first={s.first_name} last={s.last_name} size="lg" />
              <div className="text-center min-w-0 w-full">
                <p className="text-xs font-semibold text-gray-900 dark:text-white truncate">{s.first_name} {s.last_name}</p>
                <p className="text-[10px] text-gray-400 dark:text-gray-500 truncate">{s.class_name}{s.section_name ? ` · ${s.section_name}` : ''}</p>
                <p className="text-[10px] text-indigo-500 dark:text-indigo-400 font-mono mt-0.5 truncate">{s.enrollment_no}</p>
              </div>

              <button
                onClick={e => { e.stopPropagation(); setPreviewStudent(s); }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
              >
                <Eye className="h-3 w-3" /> Preview
              </button>
            </div>
          ))}
        </div>
      ) : (
        /* ── LIST VIEW ── */
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                <th className="px-4 py-3 w-10">
                  <button onClick={toggleAll}>
                    {allChecked ? <CheckSquare className="h-4 w-4 text-indigo-600" />
                      : someChecked ? <div className="h-4 w-4 rounded border-2 border-indigo-500 flex items-center justify-center"><div className="h-1.5 w-1.5 bg-indigo-500 rounded-sm"/></div>
                      : <Square className="h-4 w-4 text-gray-400" />
                    }
                  </button>
                </th>
                {['Student', 'Enrollment No', 'Class & Section', 'Academic Year', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
              {students.map(s => (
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
                      <Avatar photo={s.photo} first={s.first_name} last={s.last_name} size="sm" />
                      <span className="font-medium text-gray-900 dark:text-white">{s.first_name} {s.last_name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400 font-mono text-xs">{s.enrollment_no}</td>
                  <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{s.class_name}{s.section_name ? ` – ${s.section_name}` : ''}</td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400 text-xs">{s.academic_year}</td>
                  <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setPreviewStudent(s)}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" /> Preview
                      </button>
                      <button
                        onClick={() => handlePrint([s])}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                      >
                        <Printer className="h-3.5 w-3.5" /> Print
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Preview Modal */}
      {previewStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-xl">
            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}>
                  <CreditCard className="h-4 w-4 text-white" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">ID Card Preview</h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{previewStudent.first_name} {previewStudent.last_name}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePrint([previewStudent])}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  <Printer className="h-4 w-4" /> Print
                </button>
                <button
                  onClick={() => setPreviewStudent(null)}
                  className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  <X className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                </button>
              </div>
            </div>

            {/* Cards preview */}
            <div className="p-8 flex flex-col items-center gap-6 bg-gray-50 dark:bg-gray-950">
              {settings.printSide !== 'back' && (
                <div>
                  <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 mb-2 text-center uppercase tracking-wider">Front</p>
                  <IDCardFront student={previewStudent} school={school} settings={settings} />
                </div>
              )}
              {settings.printSide !== 'front' && (
                <div>
                  <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 mb-2 text-center uppercase tracking-wider">Back</p>
                  <IDCardBack student={previewStudent} school={school} settings={settings} />
                </div>
              )}
              <p className="text-xs text-gray-400 dark:text-gray-500">Actual print size: 85.6 × 54 mm (credit card)</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

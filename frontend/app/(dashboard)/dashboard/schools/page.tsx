'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { School } from '@/types';
import {
  Plus, Search, ToggleLeft, ToggleRight,
  MapPin, Phone, Mail, User, Building2,
  Loader2, AlertCircle, Pencil
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

const STATE_CITIES: Record<string, string[]> = {
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Nellore', 'Kurnool', 'Rajahmundry', 'Kakinada', 'Tirupati', 'Anantapur', 'Vizianagaram', 'Eluru', 'Ongole', 'Nandyal', 'Machilipatnam', 'Adoni', 'Tenali', 'Chittoor', 'Hindupur', 'Proddatur', 'Bhimavaram', 'Madanapalle', 'Guntakal', 'Dharmavaram', 'Gudivada', 'Narasaraopet', 'Tadipatri', 'Mangalagiri', 'Tadepalligudem'],
  'Arunachal Pradesh': ['Itanagar', 'Naharlagun', 'Pasighat', 'Tezpur', 'Bomdila', 'Ziro', 'Along', 'Tezu', 'Khonsa', 'Roing', 'Namsai', 'Changlang', 'Tirap'],
  'Assam': ['Guwahati', 'Silchar', 'Dibrugarh', 'Jorhat', 'Nagaon', 'Tinsukia', 'Tezpur', 'Bongaigaon', 'Dhubri', 'Diphu', 'North Lakhimpur', 'Goalpara', 'Barpeta', 'Sivasagar', 'Golaghat', 'Karimganj', 'Hailakandi', 'Cachar', 'Kamrup', 'Darrang', 'Sonitpur', 'Lakhimpur', 'Dhemaji', 'Morigaon'],
  'Bihar': ['Patna', 'Gaya', 'Bhagalpur', 'Muzaffarpur', 'Purnia', 'Darbhanga', 'Bihar Sharif', 'Arrah', 'Begusarai', 'Katihar', 'Munger', 'Chhapra', 'Danapur', 'Bettiah', 'Saharsa', 'Sasaram', 'Hajipur', 'Dehri', 'Siwan', 'Motihari', 'Nawada', 'Bagaha', 'Buxar', 'Kishanganj', 'Sitamarhi', 'Jahanabad', 'Khagaria', 'Sheohar', 'Supaul', 'Lakhisarai', 'Sheikhpura', 'Arwal'],
  'Chhattisgarh': ['Raipur', 'Bhilai', 'Korba', 'Bilaspur', 'Durg', 'Rajnandgaon', 'Jagdalpur', 'Raigarh', 'Ambikapur', 'Dhamtari', 'Mahasamund', 'Kanker', 'Kondagaon', 'Narayanpur', 'Bijapur', 'Sukma', 'Dantewada', 'Kabirdham', 'Mungeli', 'Janjgir', 'Jashpur', 'Balod', 'Baloda Bazar', 'Gariaband', 'Bemetara', 'Surajpur', 'Balrampur', 'Gaurela'],
  'Goa': ['Panaji', 'Margao', 'Vasco da Gama', 'Mapusa', 'Ponda', 'Bicholim', 'Curchorem', 'Sanquelim', 'Canacona', 'Quepem', 'Sanguem', 'Pernem', 'Tiswadi', 'Mormugao', 'Salcete', 'Bardez'],
  'Gujarat': ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Bhavnagar', 'Jamnagar', 'Gandhinagar', 'Junagadh', 'Anand', 'Navsari', 'Morbi', 'Surendranagar', 'Gir Somnath', 'Amreli', 'Botad', 'Arvalli', 'Mahisagar', 'Chhota Udaipur', 'Narmada', 'Tapi', 'Valsad', 'Dang', 'Kheda', 'Sabarkantha', 'Banaskantha', 'Patan', 'Mehsana', 'Kutch', 'Porbandar', 'Dwarka'],
  'Haryana': ['Faridabad', 'Gurgaon', 'Panipat', 'Ambala', 'Yamunanagar', 'Rohtak', 'Hisar', 'Karnal', 'Sonipat', 'Panchkula', 'Bhiwani', 'Sirsa', 'Bahadurgarh', 'Jind', 'Thanesar', 'Kaithal', 'Rewari', 'Palwal', 'Narnaul', 'Mahendragarh', 'Fatehabad', 'Jhajjar', 'Nuh', 'Pataudi', 'Hodal'],
  'Himachal Pradesh': ['Shimla', 'Dharamsala', 'Solan', 'Mandi', 'Palampur', 'Baddi', 'Nahan', 'Paonta Sahib', 'Sundernagar', 'Chamba', 'Kullu', 'Manali', 'Una', 'Hamirpur', 'Bilaspur', 'Kangra', 'Kinnaur', 'Lahaul Spiti', 'Sirmaur'],
  'Jharkhand': ['Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro', 'Deoghar', 'Phusro', 'Hazaribagh', 'Giridih', 'Ramgarh', 'Medininagar', 'Chirkunda', 'Mihijam', 'Jugsalai', 'Lohardaga', 'Chaibasa', 'Dumka', 'Sahibganj', 'Godda', 'Pakur', 'Koderma', 'Chatra', 'Gumla', 'Simdega', 'Khunti', 'Seraikela', 'Latehar', 'Garhwa'],
  'Karnataka': ['Bangalore', 'Mysore', 'Hubli', 'Dharwad', 'Mangalore', 'Belgaum', 'Gulbarga', 'Davanagere', 'Bellary', 'Bijapur', 'Shimoga', 'Tumkur', 'Raichur', 'Bidar', 'Hospet', 'Hassan', 'Gadag', 'Udupi', 'Chitradurga', 'Kolar', 'Mandya', 'Chikmagalur', 'Kodagu', 'Bagalkot', 'Koppal', 'Yadgir', 'Haveri', 'Uttara Kannada', 'Dakshina Kannada', 'Chamrajnagar', 'Ramnagara', 'Chikkaballapur', 'Bangalore Rural'],
  'Kerala': ['Thiruvananthapuram', 'Kochi', 'Kozhikode', 'Thrissur', 'Kollam', 'Palakkad', 'Alappuzha', 'Malappuram', 'Kannur', 'Kasaragod', 'Kottayam', 'Idukki', 'Ernakulam', 'Pathanamthitta', 'Wayanad'],
  'Madhya Pradesh': ['Bhopal', 'Indore', 'Jabalpur', 'Gwalior', 'Ujjain', 'Sagar', 'Rewa', 'Satna', 'Dewas', 'Chhindwara', 'Ratlam', 'Murwara', 'Singrauli', 'Burhanpur', 'Khandwa', 'Bhind', 'Morena', 'Guna', 'Shivpuri', 'Vidisha', 'Chhatarpur', 'Damoh', 'Mandsaur', 'Khargone', 'Neemuch', 'Pithampur', 'Hoshangabad', 'Itarsi', 'Sehore', 'Raisen', 'Betul', 'Harda', 'Balaghat', 'Dindori', 'Mandla', 'Shahdol', 'Umaria', 'Anuppur', 'Sidhi'],
  'Maharashtra': ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Aurangabad', 'Solapur', 'Kolhapur', 'Amravati', 'Nanded', 'Sangli', 'Malegaon', 'Jalgaon', 'Akola', 'Latur', 'Dhule', 'Ahmednagar', 'Chandrapur', 'Parbhani', 'Ichalkaranji', 'Jalna', 'Ambernath', 'Bhiwandi', 'Panvel', 'Kalyan', 'Thane', 'Navi Mumbai', 'Vasai', 'Mira Road', 'Ulhasnagar', 'Satara', 'Ratnagiri', 'Sindhudurg', 'Osmanabad', 'Beed', 'Hingoli', 'Washim', 'Yavatmal', 'Wardha', 'Gondia', 'Bhandara', 'Gadchiroli', 'Buldhana'],
  'Manipur': ['Imphal', 'Thoubal', 'Bishnupur', 'Churachandpur', 'Senapati', 'Ukhrul', 'Chandel', 'Tamenglong', 'Jiribam', 'Kakching', 'Tengnoupal', 'Pherzawl', 'Noney', 'Kangpokpi'],
  'Meghalaya': ['Shillong', 'Tura', 'Nongstoin', 'Williamnagar', 'Baghmara', 'Resubelpara', 'Jowai', 'Khliehriat', 'Nongpoh', 'Mairang', 'Mawkyrwat', 'Ampati', 'Mawsynram'],
  'Mizoram': ['Aizawl', 'Lunglei', 'Saiha', 'Champhai', 'Kolasib', 'Serchhip', 'Mamit', 'Lawngtlai', 'Siaha', 'Khawzawl', 'Hnahthial', 'Saitual', 'Khawhai'],
  'Nagaland': ['Kohima', 'Dimapur', 'Mokokchung', 'Tuensang', 'Wokha', 'Zunheboto', 'Phek', 'Kiphire', 'Longleng', 'Mon', 'Peren'],
  'Odisha': ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Brahmapur', 'Sambalpur', 'Puri', 'Balasore', 'Baripada', 'Bhadrak', 'Jharsuguda', 'Jeypore', 'Bargarh', 'Rayagada', 'Koraput', 'Balangir', 'Dhenkanal', 'Kendujhar', 'Angul', 'Paradip', 'Jajpur', 'Sundargarh'],
  'Punjab': ['Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'Bathinda', 'Mohali', 'Firozpur', 'Hoshiarpur', 'Batala', 'Pathankot', 'Moga', 'Abohar', 'Malerkotla', 'Khanna', 'Phagwara', 'Muktsar', 'Barnala', 'Rajpura', 'Sangrur', 'Kapurthala', 'Fatehgarh Sahib', 'Faridkot', 'Mansa', 'Tarn Taran', 'Nawanshahr', 'Rupnagar'],
  'Rajasthan': ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota', 'Ajmer', 'Bikaner', 'Alwar', 'Bharatpur', 'Sikar', 'Pali', 'Sri Ganganagar', 'Barmer', 'Jhunjhunu', 'Tonk', 'Chittorgarh', 'Bhilwara', 'Nagaur', 'Hanumangarh', 'Jaisalmer', 'Sawai Madhopur', 'Dholpur', 'Karauli', 'Baran', 'Bundi', 'Jhalawar', 'Rajsamand', 'Dungarpur', 'Banswara', 'Pratapgarh', 'Dausa', 'Sirohi', 'Jalore'],
  'Sikkim': ['Gangtok', 'Namchi', 'Gyalshing', 'Mangan', 'Ravangla', 'Jorethang', 'Nayabazar', 'Rangpo', 'Singtam', 'Yuksom'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli', 'Tiruppur', 'Erode', 'Vellore', 'Thoothukudi', 'Dindigul', 'Thanjavur', 'Kancheepuram', 'Kumbakonam', 'Cuddalore', 'Nagercoil', 'Karur', 'Sivakasi', 'Pudukkottai', 'Namakkal', 'Nagapattinam', 'Ramanathapuram', 'Virudhunagar', 'Krishnagiri', 'Dharmapuri', 'Ariyalur', 'Perambalur', 'Tiruvallur', 'Kanyakumari', 'Nilgiris', 'Tiruvarur', 'Villupuram', 'Ranipet', 'Chengalpattu', 'Kallakurichi', 'Tenkasi', 'Tirupathur'],
  'Telangana': ['Hyderabad', 'Warangal', 'Nizamabad', 'Khammam', 'Karimnagar', 'Ramagundam', 'Mahabubnagar', 'Nalgonda', 'Adilabad', 'Suryapet', 'Miryalaguda', 'Jagtial', 'Mancherial', 'Nirmal', 'Kamareddy', 'Sangareddy', 'Vikarabad', 'Wanaparthy', 'Nagarkurnool', 'Medak', 'Siddipet', 'Jangaon', 'Bhongir', 'Yadadri'],
  'Tripura': ['Agartala', 'Udaipur', 'Dharmanagar', 'Kailasahar', 'Belonia', 'Khowai', 'Ambassa', 'Sabroom', 'Sonamura', 'Bishalgarh', 'Kamalpur', 'Santir Bazar'],
  'Uttar Pradesh': ['Lucknow', 'Kanpur', 'Agra', 'Varanasi', 'Meerut', 'Allahabad', 'Ghaziabad', 'Noida', 'Mathura', 'Aligarh', 'Bareilly', 'Moradabad', 'Saharanpur', 'Gorakhpur', 'Faizabad', 'Jhansi', 'Muzaffarnagar', 'Firozabad', 'Hapur', 'Rampur', 'Shahjahanpur', 'Bulandshahr', 'Sambhal', 'Amroha', 'Hardoi', 'Fatehpur', 'Raebareli', 'Orai', 'Sitapur', 'Bahraich', 'Lakhimpur', 'Unnao', 'Jaunpur', 'Mirzapur', 'Sonbhadra', 'Sultanpur', 'Amethi', 'Banda', 'Chitrakoot', 'Hamirpur'],
  'Uttarakhand': ['Dehradun', 'Haridwar', 'Roorkee', 'Haldwani', 'Rudrapur', 'Kashipur', 'Rishikesh', 'Kotdwar', 'Ramnagar', 'Pithoragarh', 'Almora', 'Nainital', 'Bageshwar', 'Chamoli', 'Rudraprayag', 'Tehri', 'Uttarkashi', 'Pauri', 'Champawat', 'Udham Singh Nagar'],
  'West Bengal': ['Kolkata', 'Howrah', 'Durgapur', 'Asansol', 'Siliguri', 'Bardhaman', 'Malda', 'Baharampur', 'Habra', 'Kharagpur', 'Shantipur', 'Dankuni', 'Dhulian', 'Ranaghat', 'Haldia', 'Raiganj', 'Krishnanagar', 'Nabadwip', 'Medinipur', 'Jalpaiguri', 'Balurghat', 'Basirhat', 'Bankura', 'Purulia', 'Cooch Behar', 'Alipurduar', 'Kalimpong', 'Darjeeling'],
  'Andaman and Nicobar Islands': ['Port Blair', 'Car Nicobar', 'Diglipur', 'Rangat', 'Mayabunder', 'Campbell Bay', 'Nancowry'],
  'Chandigarh': ['Chandigarh', 'Manimajra', 'Panchkula', 'Mohali', 'Zirakpur', 'Kharar', 'Derabassi', 'Banur'],
  'Dadra and Nagar Haveli and Daman and Diu': ['Silvassa', 'Daman', 'Diu', 'Amli', 'Naroli', 'Khanvel'],
  'Delhi': ['New Delhi', 'Dwarka', 'Rohini', 'Janakpuri', 'Pitampura', 'Laxmi Nagar', 'Shahdara', 'Preet Vihar', 'Mayur Vihar', 'Vasundhara Enclave', 'Connaught Place', 'Karol Bagh', 'Saket', 'Nehru Place', 'Greater Kailash', 'Hauz Khas', 'Vasant Kunj', 'Narela', 'Bawana', 'Mundka'],
  'Jammu and Kashmir': ['Srinagar', 'Jammu', 'Anantnag', 'Sopore', 'Baramulla', 'Kathua', 'Udhampur', 'Rajouri', 'Punch', 'Doda', 'Ramban', 'Kishtwar', 'Shopian', 'Pulwama', 'Budgam', 'Bandipora', 'Ganderbal', 'Kulgam', 'Kupwara', 'Reasi', 'Samba'],
  'Ladakh': ['Leh', 'Kargil', 'Diskit', 'Padum', 'Nyoma', 'Dras', 'Zanskar', 'Nubra'],
  'Lakshadweep': ['Kavaratti', 'Agatti', 'Minicoy', 'Androth', 'Amini', 'Kiltan', 'Chetlat', 'Kadmat', 'Kalpeni', 'Andretti'],
  'Puducherry': ['Puducherry', 'Karaikal', 'Mahe', 'Yanam', 'Oulgaret', 'Villianur', 'Ariyankuppam', 'Bahour'],
};

const INDIAN_STATES = Object.keys(STATE_CITIES).sort();

const BASE_BOARDS = ['CBSE', 'ICSE', 'RBSE', 'UP Board', 'MP Board', 'Maharashtra Board', 'Gujarat Board', 'Punjab Board', 'Haryana Board', 'Bihar Board'];
const LS_BOARDS_KEY = 'school_erp_custom_boards';
const LS_CITIES_KEY = 'school_erp_custom_cities';
const LS_STATES_KEY = 'school_erp_custom_states';

function getLS<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
}
function saveToLS(key: string, items: string[]) {
  localStorage.setItem(key, JSON.stringify(items));
}
function addToLS(key: string, value: string) {
  const existing: string[] = getLS(key, []);
  if (!existing.includes(value)) saveToLS(key, [...existing, value]);
}

function getDefaultAcademicYear(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const startYear = month >= 4 ? year : year - 1;
  return `${startYear}-${(startYear + 1).toString().slice(-2)}`;
}

function getAcademicYearOptions(): string[] {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const currentStart = month >= 4 ? year : year - 1;
  return Array.from({ length: 5 }, (_, i) => {
    const s = currentStart - 1 + i;
    return `${s}-${(s + 1).toString().slice(-2)}`;
  });
}

const inputClass = 'w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder-gray-400 dark:placeholder-gray-500';
const selectClass = `${inputClass} appearance-none`;

const emptyForm = {
  name: '', address: '', city: '', state: '',
  contact_number: '', email: '', principal_name: '',
  affiliation_board: '', academic_year: getDefaultAcademicYear(),
  subscription_amount: '',
};

export default function SchoolsPage() {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const [customBoards, setCustomBoards] = useState<string[]>([]);
  const [customBoardInput, setCustomBoardInput] = useState('');

  const [customStates, setCustomStates] = useState<string[]>([]);
  const [customStateInput, setCustomStateInput] = useState('');

  const [customCities, setCustomCities] = useState<Record<string, string[]>>({});
  const [customCityInput, setCustomCityInput] = useState('');

  useEffect(() => {
    setCustomBoards(getLS<string[]>(LS_BOARDS_KEY, []));
    setCustomStates(getLS<string[]>(LS_STATES_KEY, []));
    setCustomCities(getLS<Record<string, string[]>>(LS_CITIES_KEY, {}));
  }, []);

  const allBoards = [...BASE_BOARDS, ...customBoards, 'Other'];
  const allStates = [...INDIAN_STATES, ...customStates, 'Other'].sort((a, b) =>
    a === 'Other' ? 1 : b === 'Other' ? -1 : a.localeCompare(b)
  );

  function getCitiesForState(state: string): string[] {
    if (!state || state === 'Other') return [];
    const base = STATE_CITIES[state] || [];
    const custom = customCities[state] || [];
    return [...base, ...custom, 'Other'];
  }

  const fetchSchools = async () => {
    try {
      const res = await api.get('/schools');
      setSchools(res.data.schools);
    } catch {
      toast.error('Failed to fetch schools');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSchools(); }, []);

  function resolveOther(value: string, knownList: string[]): { dropdown: string; custom: string } {
    if (!value) return { dropdown: '', custom: '' };
    if (knownList.includes(value)) return { dropdown: value, custom: '' };
    return { dropdown: 'Other', custom: value };
  }

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm, academic_year: getDefaultAcademicYear() });
    setCustomBoardInput('');
    setCustomStateInput('');
    setCustomCityInput('');
    setShowModal(true);
  };

  const openEdit = (school: School) => {
    setEditingId(school.id);
    const knownStates = [...INDIAN_STATES, ...getLS<string[]>(LS_STATES_KEY, [])];
    const knownBoards = [...BASE_BOARDS, ...getLS<string[]>(LS_BOARDS_KEY, [])];

    const stateRes = resolveOther(school.state || '', knownStates);
    const boardRes = resolveOther(school.affiliation_board || '', knownBoards);

    const stateForCity = stateRes.dropdown === 'Other' ? '' : stateRes.dropdown;
    const knownCities = stateForCity
      ? [...(STATE_CITIES[stateForCity] || []), ...(getLS<Record<string, string[]>>(LS_CITIES_KEY, {})[stateForCity] || [])]
      : [];
    const cityRes = knownCities.length > 0
      ? resolveOther(school.city || '', knownCities)
      : { dropdown: school.city || '', custom: '' };

    setForm({
      name: school.name || '',
      address: school.address || '',
      city: cityRes.dropdown,
      state: stateRes.dropdown,
      contact_number: school.contact_number || '',
      email: school.email || '',
      principal_name: school.principal_name || '',
      affiliation_board: boardRes.dropdown,
      academic_year: school.academic_year || getDefaultAcademicYear(),
      subscription_amount: school.subscription_amount != null ? String(school.subscription_amount) : '',
    });
    setCustomStateInput(stateRes.custom);
    setCustomBoardInput(boardRes.custom);
    setCustomCityInput(cityRes.custom);
    setShowModal(true);
  };

  const handleToggle = async (id: number, currentStatus: boolean) => {
    try {
      await api.patch(`/schools/${id}/toggle`);
      toast.success(currentStatus ? 'School deactivated!' : 'School activated!');
      fetchSchools();
    } catch {
      toast.error('Failed to update status');
    }
  };

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();

    const finalState = form.state === 'Other' ? customStateInput.trim() : form.state;
    const finalCity = form.city === 'Other' ? customCityInput.trim() : form.city;
    const finalBoard = form.affiliation_board === 'Other' ? customBoardInput.trim() : form.affiliation_board;

    if (form.state === 'Other' && !finalState) { toast.error('Please enter a state name'); return; }
    if (form.city === 'Other' && !finalCity) { toast.error('Please enter a city name'); return; }
    if (form.affiliation_board === 'Other' && !finalBoard) { toast.error('Please enter a board name'); return; }

    const payload = {
      ...form,
      state: finalState,
      city: finalCity,
      affiliation_board: finalBoard,
      subscription_amount: form.subscription_amount ? Number(form.subscription_amount) : null,
    };

    setSubmitting(true);
    try {
      if (editingId !== null) {
        await api.put(`/schools/${editingId}`, payload);
        toast.success('School updated successfully!');
      } else {
        await api.post('/schools', payload);
        toast.success('School created successfully!');
      }

      if (form.state === 'Other' && finalState) {
        addToLS(LS_STATES_KEY, finalState);
        setCustomStates(getLS<string[]>(LS_STATES_KEY, []));
      }
      if (form.city === 'Other' && finalCity && finalState) {
        const stored: Record<string, string[]> = getLS(LS_CITIES_KEY, {});
        const existing = stored[finalState] || [];
        if (!existing.includes(finalCity)) {
          stored[finalState] = [...existing, finalCity];
          saveToLS(LS_CITIES_KEY, stored as any);
          setCustomCities({ ...stored });
        }
      }
      if (form.affiliation_board === 'Other' && finalBoard) {
        addToLS(LS_BOARDS_KEY, finalBoard);
        setCustomBoards(getLS<string[]>(LS_BOARDS_KEY, []));
      }

      setShowModal(false);
      setForm({ ...emptyForm, academic_year: getDefaultAcademicYear() });
      setCustomBoardInput(''); setCustomStateInput(''); setCustomCityInput('');
      fetchSchools();
    } catch (err: any) {
      toast.error(err.response?.data?.message || (editingId ? 'Failed to update school' : 'Failed to create school'));
    } finally {
      setSubmitting(false);
    }
  };

  const citiesForState = getCitiesForState(form.state);
  const filtered = schools.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.city?.toLowerCase().includes(search.toLowerCase())
  );
  const academicYearOptions = getAcademicYearOptions();

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Schools</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Manage all your schools</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90"
          style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
        >
          <Plus className="h-4 w-4" />
          Add School
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          type="text"
          placeholder="Search schools..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500"
        />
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
          <p className="text-gray-500 dark:text-gray-400 text-sm">No schools found</p>
          <button onClick={openCreate} className="mt-4 text-sm text-indigo-600 hover:text-indigo-800">
            Add your first school
          </button>
        </div>
      )}

      {/* Schools Grid */}
      {!loading && filtered.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((school) => (
            <div
              key={school.id}
              className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 hover:shadow-md transition-shadow duration-200"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div
                    className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: school.is_active ? '#eef2ff' : '#f9fafb' }}
                  >
                    <Building2 className="h-5 w-5" style={{ color: school.is_active ? '#4f46e5' : '#9ca3af' }} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-white text-sm leading-tight">{school.name}</h3>
                    <span
                      className="text-xs font-medium px-2 py-0.5 rounded-full mt-1 inline-block"
                      style={{
                        background: school.is_active ? '#ecfdf5' : '#fef2f2',
                        color: school.is_active ? '#059669' : '#dc2626'
                      }}
                    >
                      {school.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEdit(school)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-500 hover:bg-indigo-50 transition-colors"
                    title="Edit school"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleToggle(school.id, school.is_active)}
                    className="transition-opacity hover:opacity-70"
                    title={school.is_active ? 'Deactivate' : 'Activate'}
                  >
                    {school.is_active
                      ? <ToggleRight className="h-7 w-7 text-indigo-500" />
                      : <ToggleLeft className="h-7 w-7 text-gray-400" />
                    }
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {school.city && (
                  <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                    <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
                    {school.city}{school.state ? `, ${school.state}` : ''}
                  </div>
                )}
                {school.contact_number && (
                  <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                    <Phone className="h-3.5 w-3.5 flex-shrink-0" />
                    {school.contact_number}
                  </div>
                )}
                {school.email && (
                  <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                    <Mail className="h-3.5 w-3.5 flex-shrink-0" />
                    {school.email}
                  </div>
                )}
                {school.principal_name && (
                  <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                    <User className="h-3.5 w-3.5 flex-shrink-0" />
                    {school.principal_name}
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-gray-50 dark:border-gray-800 flex items-center justify-between">
                <span className="text-xs text-gray-400">{school.affiliation_board || 'No board set'}</span>
                <span className="text-xs text-gray-400">
                  {school.subscription_amount != null ? `₹${Number(school.subscription_amount).toLocaleString('en-IN')}` : school.academic_year || '—'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit School Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="p-6 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">{editingId ? 'Edit School' : 'Add New School'}</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Fill in the school details</p>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* School Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">School Name *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={inputClass}
                  placeholder="DHS School Branch 1"
                  required
                />
              </div>

              {/* State + City */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">State</label>
                  <select
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value, city: '' })}
                    className={selectClass}
                  >
                    <option value="">Select state</option>
                    {allStates.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  {form.state === 'Other' && (
                    <input
                      type="text"
                      value={customStateInput}
                      onChange={(e) => setCustomStateInput(e.target.value)}
                      className={`${inputClass} mt-2`}
                      placeholder="Enter state name"
                      required
                    />
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">City</label>
                  {form.state && form.state !== 'Other' ? (
                    <>
                      <select
                        value={form.city}
                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                        className={selectClass}
                      >
                        <option value="">Select city</option>
                        {citiesForState.map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      {form.city === 'Other' && (
                        <input
                          type="text"
                          value={customCityInput}
                          onChange={(e) => setCustomCityInput(e.target.value)}
                          className={`${inputClass} mt-2`}
                          placeholder="Enter city name"
                          required
                        />
                      )}
                    </>
                  ) : (
                    <input
                      type="text"
                      value={form.state === 'Other' ? customCityInput : form.city}
                      onChange={(e) => {
                        if (form.state === 'Other') setCustomCityInput(e.target.value);
                        else setForm({ ...form, city: e.target.value });
                      }}
                      className={inputClass}
                      placeholder={form.state === 'Other' ? 'Enter city name' : 'Select state first'}
                      disabled={!form.state}
                    />
                  )}
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Address</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className={inputClass}
                  placeholder="123 Main Street"
                />
              </div>

              {/* Contact + Email */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Contact Number</label>
                  <input
                    type="text"
                    value={form.contact_number}
                    onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
                    className={inputClass}
                    placeholder="9876543210"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={inputClass}
                    placeholder="school@email.com"
                  />
                </div>
              </div>

              {/* Principal */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Principal Name</label>
                <input
                  type="text"
                  value={form.principal_name}
                  onChange={(e) => setForm({ ...form, principal_name: e.target.value })}
                  className={inputClass}
                  placeholder="Mr. Sharma"
                />
              </div>

              {/* Board + Academic Year */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Affiliation Board</label>
                  <select
                    value={form.affiliation_board}
                    onChange={(e) => {
                      setForm({ ...form, affiliation_board: e.target.value });
                      if (e.target.value !== 'Other') setCustomBoardInput('');
                    }}
                    className={selectClass}
                  >
                    <option value="">Select board</option>
                    {allBoards.map(b => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                  {form.affiliation_board === 'Other' && (
                    <input
                      type="text"
                      value={customBoardInput}
                      onChange={(e) => setCustomBoardInput(e.target.value)}
                      className={`${inputClass} mt-2`}
                      placeholder="Enter board name"
                      required
                    />
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Academic Year</label>
                  <select
                    value={form.academic_year}
                    onChange={(e) => setForm({ ...form, academic_year: e.target.value })}
                    className={selectClass}
                  >
                    {academicYearOptions.map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Subscription Amount */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Subscription Amount (per year)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400 font-medium">₹</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.subscription_amount}
                    onChange={(e) => setForm({ ...form, subscription_amount: e.target.value })}
                    className={`${inputClass} pl-8`}
                    placeholder="Enter annual subscription amount"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  {submitting ? (editingId ? 'Updating...' : 'Creating...') : (editingId ? 'Update School' : 'Create School')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

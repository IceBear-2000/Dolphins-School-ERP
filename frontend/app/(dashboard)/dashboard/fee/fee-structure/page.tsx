'use client';

import { useEffect, useState, useMemo } from 'react';
import api from '@/lib/api';
import { can } from '@/lib/permissions';
import {
  IndianRupee, Loader2, Save, Copy, AlertCircle, Info, ChevronDown
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface FeeType {
  fee_type_id: number;
  fee_type_name: string;
  fee_type_code: string;
  frequency: string;
}

interface ClassFee {
  fee_type_id: number;
  fee_type_name: string;
  fee_type_code: string;
  frequency: string;
  amount: number;
  structure_id: number | null;
}

interface ClassData {
  class_id: number;
  class_name: string;
  fees: ClassFee[];
}

// Session Logic
function getCurrentSession() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed
  const startYear = month >= 3 ? year : year - 1;
  return `${startYear}-${String(startYear + 1).slice(-2)}`;
}

function getSessionOptions() {
  const current = getCurrentSession();
  const startYear = parseInt(current.split('-')[0]);
  const options = [];
  for (let i = -2; i <= 2; i++) {
    const y = startYear + i;
    options.push(`${y}-${String(y + 1).slice(-2)}`);
  }
  return options;
}

const FREQ_LABEL: Record<string, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  one_time: 'One Time',
  on_demand: 'On Demand',
};

export default function FeeStructurePage() {
  const [session, setSession] = useState(getCurrentSession());
  const [feeTypes, setFeeTypes] = useState<FeeType[]>([]);
  const [classesData, setClassesData] = useState<ClassData[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  
  // Track edited values as strings: { "classId-feeTypeId": "amount" }
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});

  const sessionOptions = useMemo(() => getSessionOptions(), []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/fee/structures?session=${session}`);
      if (res.data.success) {
        setClassesData(res.data.data);
        setFeeTypes(res.data.feeTypes);
        setEditedValues({}); // Clear edits on session change
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to fetch fee structures');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [session]);

  const handleAmountChange = (classId: number, feeTypeId: number, value: string) => {
    setEditedValues(prev => ({
      ...prev,
      [`${classId}-${feeTypeId}`]: value,
    }));
  };

  const handleAmountBlur = (classId: number, feeTypeId: number) => {
    const key = `${classId}-${feeTypeId}`;
    setEditedValues(prev => {
      if (!(key in prev)) return prev;
      const v = prev[key];
      if (v === '' || v === '-') return { ...prev, [key]: '0' };
      return prev;
    });
  };

  const isDirty = (classId: number, feeTypeId: number) => {
    return `${classId}-${feeTypeId}` in editedValues;
  };

  const getDisplayValue = (classId: number, feeTypeId: number): string => {
    const key = `${classId}-${feeTypeId}`;
    if (key in editedValues) return editedValues[key];
    const cls = classesData.find(c => c.class_id === classId);
    const fee = cls?.fees.find(f => f.fee_type_id === feeTypeId);
    return String(fee?.amount ?? 0);
  };

  const getAmount = (classId: number, feeTypeId: number): number => {
    const key = `${classId}-${feeTypeId}`;
    if (key in editedValues) return parseInt(editedValues[key]) || 0;
    const cls = classesData.find(c => c.class_id === classId);
    const fee = cls?.fees.find(f => f.fee_type_id === feeTypeId);
    return fee?.amount || 0;
  };

  const calculateAnnualTotal = (cls: ClassData) => {
    return cls.fees.reduce((total, fee) => {
      if (fee.frequency === 'on_demand') return total;
      const amount = getAmount(cls.class_id, fee.fee_type_id);
      if (fee.frequency === 'monthly') return total + (amount * 12);
      if (fee.frequency === 'quarterly') return total + (amount * 4);
      return total + amount;
    }, 0);
  };

  const calculateColumnTotal = (feeTypeId: number) => {
    return classesData.reduce((total, cls) => {
      return total + getAmount(cls.class_id, feeTypeId);
    }, 0);
  };

  const handleSaveAll = async () => {
    if (Object.keys(editedValues).length === 0) return;
    
    setSaving(true);
    try {
      const structures = Object.entries(editedValues).map(([key, rawValue]) => {
        const [classId, feeTypeId] = key.split('-').map(Number);
        const cls = classesData.find(c => c.class_id === classId);
        const fee = cls?.fees.find(f => f.fee_type_id === feeTypeId);
        return {
          class_id: classId,
          fee_type_id: feeTypeId,
          amount: parseInt(rawValue) || 0,
          frequency: fee?.frequency || 'monthly'
        };
      });

      const res = await api.post('/fee/structures/bulk', { session, structures });
      if (res.data.success) {
        toast.success(res.data.message || 'Saved successfully');
        fetchData();
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyFromLast = async () => {
    const fromSession = sessionOptions[sessionOptions.indexOf(session) - 1];
    if (!fromSession) {
      toast.error('Previous session not available in options');
      return;
    }

    if (!confirm(`Are you sure you want to copy fee structures from ${fromSession} to ${session}? Existing records in ${session} will be skipped.`)) {
      return;
    }

    setCopying(true);
    try {
      const res = await api.post('/fee/structures/copy-session', {
        from_session: fromSession,
        to_session: session
      });
      if (res.data.success) {
        toast.success(`Copied ${res.data.copiedCount} records successfully`);
        fetchData();
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to copy session');
    } finally {
      setCopying(false);
    }
  };

  // On Demand fees have no fixed structure — excluded from the grid
  const structureFeeTypes = feeTypes.filter(ft => ft.frequency !== 'on_demand');
  const onDemandFeeTypes = feeTypes.filter(ft => ft.frequency === 'on_demand');

  if (loading && classesData.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!loading && structureFeeTypes.length === 0) {
    return (
      <div className="p-8 text-center bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
        <AlertCircle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">No Fee Types Configured</h3>
        <p className="text-gray-500 dark:text-gray-400 mt-2">Please add fee types first to configure the fee structure.</p>
        <a href="/dashboard/fee/fee-types" className="inline-block mt-4 text-blue-600 hover:underline font-medium">
          Go to Fee Types
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Toaster />
      
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <IndianRupee className="h-6 w-6 text-blue-600" />
            Fee Structure
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Manage class-wise fee amounts for the selected session</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <select
              value={session}
              onChange={(e) => setSession(e.target.value)}
              className="appearance-none pl-4 pr-10 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
            >
              {sessionOptions.map(opt => (
                <option key={opt} value={opt}>Session {opt}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          </div>

          {can('fee', 'edit') && (
            <>
              <button
                onClick={handleCopyFromLast}
                disabled={copying || loading}
                className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
              >
                {copying ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
                Copy from Last Session
              </button>

              <button
                onClick={handleSaveAll}
                disabled={saving || Object.keys(editedValues).length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {Object.keys(editedValues).length > 0
                  ? `Save Changes (${Object.keys(editedValues).length} cell${Object.keys(editedValues).length === 1 ? '' : 's'} edited)`
                  : 'Save All Changes'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700">
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase sticky left-0 bg-gray-50 dark:bg-gray-900 z-10">Class</th>
                {structureFeeTypes.map(ft => (
                  <th key={ft.fee_type_id} className="px-6 py-4 text-xs font-bold text-gray-500 uppercase min-w-[150px]">
                    <div className="flex flex-col">
                      <span>{ft.fee_type_name}</span>
                      <span className="text-[10px] font-normal lowercase opacity-70">({FREQ_LABEL[ft.frequency]})</span>
                    </div>
                  </th>
                ))}
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase min-w-[150px] text-right">Annual Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
              {classesData.map((cls, rowIdx) => (
                <tr key={cls.class_id} className="hover:bg-gray-50/50 dark:hover:bg-gray-900/20 transition-colors">
                  <td className="px-6 py-4 font-semibold text-gray-900 dark:text-gray-100 sticky left-0 bg-white dark:bg-gray-800 z-10 border-r border-gray-50 dark:border-gray-700/50">
                    {cls.class_name}
                  </td>
                  {structureFeeTypes.map((ft, colIdx) => {
                    const displayVal = getDisplayValue(cls.class_id, ft.fee_type_id);
                    const numVal = parseInt(displayVal) || 0;
                    const dirty = isDirty(cls.class_id, ft.fee_type_id);
                    return (
                      <td key={ft.fee_type_id} className="px-3 py-2">
                        <div className={`flex items-center border rounded-lg overflow-hidden transition-all ${
                          dirty
                            ? 'border-blue-400 bg-blue-50 dark:bg-blue-900/20'
                            : 'border-gray-200 dark:border-gray-700'
                        }`}>
                          <span className="pl-3 text-gray-400 dark:text-gray-500 text-sm select-none">₹</span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={displayVal}
                            tabIndex={rowIdx * structureFeeTypes.length + colIdx + 1}
                            onChange={(e) => handleAmountChange(cls.class_id, ft.fee_type_id, e.target.value)}
                            onFocus={(e) => e.target.select()}
                            onBlur={() => handleAmountBlur(cls.class_id, ft.fee_type_id)}
                            className="w-28 py-2 pr-3 text-right bg-transparent text-gray-900 dark:text-gray-100 text-sm outline-none focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            disabled={!can('fee', 'edit')}
                          />
                        </div>
                        {ft.frequency !== 'one_time' && numVal > 0 && (
                          <p className="text-[10px] text-gray-400 mt-1 text-right">
                            {ft.frequency === 'monthly' ? `₹${(numVal * 12).toLocaleString()}/yr` : `₹${(numVal * 4).toLocaleString()}/yr`}
                          </p>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-6 py-4 text-right">
                    <span className="font-bold text-gray-900 dark:text-gray-100">
                      ₹{calculateAnnualTotal(cls).toLocaleString()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-gray-50 dark:bg-gray-900/50 border-t border-gray-100 dark:border-gray-700 font-bold">
                <td className="px-6 py-4 text-sm text-gray-700 dark:text-gray-300 uppercase sticky left-0 bg-gray-50 dark:bg-gray-900 z-10">Totals</td>
                {structureFeeTypes.map(ft => (
                  <td key={ft.fee_type_id} className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                    ₹{calculateColumnTotal(ft.fee_type_id).toLocaleString()}
                  </td>
                ))}
                <td className="px-6 py-4 text-right text-blue-600 dark:text-blue-400">
                  ₹{classesData.reduce((acc, cls) => acc + calculateAnnualTotal(cls), 0).toLocaleString()}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* On Demand fee types note */}
      {onDemandFeeTypes.length > 0 && (
        <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-100 dark:border-orange-800 rounded-xl p-4 flex gap-3">
          <Info className="h-5 w-5 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-orange-900 dark:text-orange-300 uppercase tracking-wide">On Demand Fees Not Shown</p>
            <p className="text-xs text-orange-700 dark:text-orange-400 leading-relaxed">
              On Demand fees ({onDemandFeeTypes.map(f => f.fee_type_name).join(', ')}) are not part of the fee structure.
              They can be charged directly at the time of fee collection.
            </p>
          </div>
        </div>
      )}

      {/* Footer Hint */}
      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-xl p-4 flex gap-3">
        <Info className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-blue-900 dark:text-blue-300 uppercase tracking-wide">Frequency Guide</p>
          <ul className="text-xs text-blue-700 dark:text-blue-400 space-y-1 list-disc list-inside">
            <li><strong>Monthly:</strong> Amount entered is per month. Annual total = Amount × 12.</li>
            <li><strong>Quarterly:</strong> Amount entered is per quarter. Annual total = Amount × 4.</li>
            <li><strong>One Time:</strong> Amount entered is once per session. Annual total = Amount.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { clearMustChangePassword, getMustChangePassword } from '@/lib/auth';
import { KeyRound, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

const INPUT = 'w-full px-4 py-3 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 pr-11';

function getStrength(password: string): { score: number; label: string; color: string } {
  let score = 0;
  if (password.length >= 8)           score++;
  if (/[A-Z]/.test(password))         score++;
  if (/[0-9]/.test(password))         score++;
  if (/[^A-Za-z0-9]/.test(password))  score++;
  if (score <= 1) return { score, label: 'Weak',   color: '#ef4444' };
  if (score === 2) return { score, label: 'Fair',   color: '#f59e0b' };
  if (score === 3) return { score, label: 'Good',   color: '#3b82f6' };
  return              { score, label: 'Strong', color: '#10b981' };
}

export default function ChangePasswordPage() {
  const router   = useRouter();
  const isForced = getMustChangePassword();

  const [form, setForm]     = useState({ current: '', newPass: '', confirm: '' });
  const [show, setShow]     = useState({ current: false, newPass: false, confirm: false });
  const [saving, setSaving] = useState(false);

  const strength = getStrength(form.newPass);

  const validate = (): string | null => {
    if (!form.current)                return 'Enter your current password';
    if (form.newPass.length < 8)      return 'New password must be at least 8 characters';
    if (!/[A-Z]/.test(form.newPass))  return 'New password must contain at least one uppercase letter';
    if (!/[0-9]/.test(form.newPass))  return 'New password must contain at least one number';
    if (form.newPass !== form.confirm) return 'Passwords do not match';
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate();
    if (err) { toast.error(err); return; }
    setSaving(true);
    try {
      await api.put('/auth/change-password', {
        current_password: form.current,
        new_password: form.newPass,
      });
      clearMustChangePassword();
      toast.success('Password changed successfully!');
      setTimeout(() => router.push('/dashboard'), 800);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to change password');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <Toaster position="top-right" />

      <div className="w-full max-w-md">

        <div className="text-center mb-8">
          <div
            className="h-14 w-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
          >
            <KeyRound className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">
            {isForced ? 'Set New Password' : 'Change Password'}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {isForced
              ? 'You must set a new password before continuing.'
              : 'Update your account password below.'}
          </p>
        </div>

        {isForced && (
          <div className="mb-6 flex items-start gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200">
            <ShieldCheck className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-amber-800">
              For security, your temporary password must be changed before you can access the system.
            </p>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-gray-100 p-8 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-5">

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Current Password</label>
              <div className="relative">
                <input
                  type={show.current ? 'text' : 'password'}
                  value={form.current}
                  onChange={(e) => setForm({ ...form, current: e.target.value })}
                  className={INPUT}
                  placeholder="Enter current password"
                  required
                />
                <button type="button" onClick={() => setShow(s => ({ ...s, current: !s.current }))}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {show.current ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">New Password</label>
              <div className="relative">
                <input
                  type={show.newPass ? 'text' : 'password'}
                  value={form.newPass}
                  onChange={(e) => setForm({ ...form, newPass: e.target.value })}
                  className={INPUT}
                  placeholder="Min 8 chars, 1 uppercase, 1 number"
                  required
                />
                <button type="button" onClick={() => setShow(s => ({ ...s, newPass: !s.newPass }))}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {show.newPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.newPass && (
                <div className="mt-2">
                  <div className="flex gap-1 mb-1">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className="h-1.5 flex-1 rounded-full transition-all duration-300"
                        style={{ background: i <= strength.score ? strength.color : '#e5e7eb' }}
                      />
                    ))}
                  </div>
                  <p className="text-xs font-medium" style={{ color: strength.color }}>{strength.label}</p>
                </div>
              )}
              <p className="text-xs text-gray-400 mt-1">Minimum 8 characters · 1 uppercase · 1 number</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Confirm New Password</label>
              <div className="relative">
                <input
                  type={show.confirm ? 'text' : 'password'}
                  value={form.confirm}
                  onChange={(e) => setForm({ ...form, confirm: e.target.value })}
                  className={INPUT}
                  placeholder="Re-enter new password"
                  required
                />
                <button type="button" onClick={() => setShow(s => ({ ...s, confirm: !s.confirm }))}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {show.confirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.confirm && form.newPass !== form.confirm && (
                <p className="text-xs text-red-500 mt-1">Passwords do not match</p>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 disabled:opacity-50 mt-2"
              style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
            >
              {saving ? 'Saving...' : isForced ? 'Set Password & Continue' : 'Change Password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

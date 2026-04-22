'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { setAuth } from '@/lib/auth';
import toast, { Toaster } from 'react-hot-toast';
import { Users, CalendarCheck, Wallet, BookOpenCheck, GraduationCap, LockKeyhole, Sun, Moon } from 'lucide-react';

const features = [
  { icon: Users, title: 'Student Management', desc: 'Profiles, enrollment & records' },
  { icon: CalendarCheck, title: 'Attendance Tracking', desc: 'Real-time daily attendance' },
  { icon: Wallet, title: 'Fee & Billing', desc: 'Invoices and online payments' },
  { icon: BookOpenCheck, title: 'Exams & Results', desc: 'Grading and report cards' },
];

export default function LoginPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [lockError, setLockError] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const saved = localStorage.getItem('theme') as 'light' | 'dark' | null;
    if (saved) setTheme(saved);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('theme', theme);
  }, [theme]);

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    setLockError('');
    setLoading(true);
    try {
      const response = await api.post('/auth/login', formData);
      const { token, user, must_change_password } = response.data;
      setAuth(token, user, must_change_password);
      toast.success('Login successful!');
      router.push(must_change_password ? '/dashboard/change-password' : '/dashboard');
    } catch (error: any) {
      const msg: string = error.response?.data?.message || 'Login failed';
      if (msg.toLowerCase().includes('locked')) {
        setLockError(msg);
      } else {
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <style>{`
        @keyframes blob {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(30px, -30px) scale(1.05); }
          66% { transform: translate(-20px, 20px) scale(0.95); }
        }
        @keyframes shape-float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-15px); }
        }
        @keyframes fade-up {
          from { opacity: 0; transform: translateY(24px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes float-slow {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        .animate-blob {
          animation: blob 20s infinite ease-in-out;
        }
        .animate-shape-float {
          animation: shape-float 6s infinite ease-in-out;
        }
        .animate-fade-up {
          animation: fade-up 0.7s ease-out forwards;
        }
        .animate-spin-slow {
          animation: spin-slow 12s linear infinite;
        }
        .animate-float-slow {
          animation: float-slow 4s ease-in-out infinite;
        }
        .bg-grid-pattern {
          background-image:
            linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px);
          background-size: 40px 40px;
        }
        .bg-gradient-brand {
          background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 40%, #312e81 100%);
        }
        .bg-gradient-glow {
          background: radial-gradient(ellipse at 60% 40%, rgba(99,102,241,0.25) 0%, transparent 70%);
        }
        .glass-card {
          background: rgba(255,255,255,0.05);
          backdrop-filter: blur(20px);
          border: 1px solid rgba(255,255,255,0.1);
        }
        .transition-smooth {
          transition: all 0.25s ease;
        }
      `}</style>

      <Toaster position="top-right" />

      <main className="min-h-screen w-full relative overflow-hidden bg-gradient-brand text-white flex items-center justify-center p-4 sm:p-8">

        {/* Animated grid */}
        <div className="absolute inset-0 bg-grid-pattern opacity-40 pointer-events-none" />

        {/* Ambient glow */}
        <div className="absolute inset-0 bg-gradient-glow opacity-80 pointer-events-none" />

        {/* Blobs */}
        <div
          className="absolute -top-32 -left-32 h-96 w-96 rounded-full blur-3xl animate-blob pointer-events-none"
          style={{ background: 'rgba(99,102,241,0.3)' }}
        />
        <div
          className="absolute -bottom-32 -right-32 h-[28rem] w-[28rem] rounded-full blur-3xl animate-blob pointer-events-none"
          style={{ background: 'rgba(139,92,246,0.3)', animationDelay: '4s' }}
        />
        <div
          className="absolute top-1/3 right-1/4 h-72 w-72 rounded-full blur-3xl animate-blob pointer-events-none"
          style={{ background: 'rgba(255,255,255,0.08)', animationDelay: '8s' }}
        />

        {/* Floating geometric shapes */}
        <div
          className="absolute top-16 right-[12%] h-16 w-16 rounded-2xl animate-shape-float pointer-events-none"
          style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)' }}
        />
        <div
          className="absolute bottom-24 left-[10%] h-20 w-20 rounded-full animate-shape-float pointer-events-none"
          style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)', animationDelay: '3s' }}
        />
        <div
          className="absolute top-1/2 left-[6%] h-12 w-12 rotate-45 animate-shape-float pointer-events-none"
          style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)', animationDelay: '5s' }}
        />
        <div
          className="absolute bottom-[18%] right-[8%] h-14 w-14 rounded-xl animate-spin-slow pointer-events-none"
          style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)' }}
        />

        {/* Sparkle dots */}
        <div className="absolute top-[20%] left-[20%] h-2 w-2 rounded-full animate-pulse pointer-events-none" style={{ background: 'rgba(255,255,255,0.7)' }} />
        <div className="absolute top-[70%] left-[35%] h-1.5 w-1.5 rounded-full animate-pulse pointer-events-none" style={{ background: 'rgba(255,255,255,0.6)', animationDelay: '1s' }} />
        <div className="absolute top-[30%] right-[25%] h-2 w-2 rounded-full animate-pulse pointer-events-none" style={{ background: 'rgba(255,255,255,0.7)', animationDelay: '2s' }} />

        {/* Main card */}
        <div className="relative z-10 w-full max-w-6xl glass-card shadow-2xl rounded-3xl overflow-hidden grid lg:grid-cols-2 animate-fade-up">

          {/* LEFT — Branding */}
          <div
            className="relative hidden lg:flex flex-col justify-between p-10 xl:p-12 overflow-hidden"
            style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)' }}
          >
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ background: 'radial-gradient(ellipse at 70% 30%, rgba(99,102,241,0.2) 0%, transparent 70%)' }}
            />
            <div
              className="absolute top-10 right-10 h-40 w-40 rounded-full blur-2xl pointer-events-none"
              style={{ background: 'rgba(255,255,255,0.06)' }}
            />

            {/* Logo */}
            <div className="relative z-10 flex items-center gap-3">
              <div
                className="h-10 w-10 rounded-xl flex items-center justify-center"
                style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.2)', backdropFilter: 'blur(8px)' }}
              >
                <GraduationCap className="h-5 w-5 text-white" />
              </div>
              <span className="font-bold text-lg tracking-tight text-white">School ERP</span>
            </div>

            {/* Heading + Features */}
            <div className="relative z-10 max-w-md">
              <h1 className="text-4xl xl:text-5xl font-extrabold leading-tight tracking-tight text-white">
                Welcome to{' '}
                <span className="block">School ERP</span>
              </h1>
              <p className="mt-4 text-lg" style={{ color: 'rgba(255,255,255,0.8)' }}>
                Smart management for students, teachers, and administration.
              </p>

              <div className="mt-8 grid grid-cols-2 gap-3">
                {features.map((f) => (
                  <div
                    key={f.title}
                    className="group flex items-start gap-3 rounded-xl p-3.5 transition-smooth hover:-translate-y-1 cursor-default"
                    style={{
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.12)',
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.15)';
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.08)';
                    }}
                  >
                    <div
                      className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0 transition-smooth group-hover:scale-110 group-hover:rotate-6"
                      style={{ background: 'rgba(255,255,255,0.2)' }}
                    >
                      <f.icon className="h-4 w-4 text-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-white leading-tight">{f.title}</p>
                      <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.65)' }}>{f.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Hero image placeholder */}
            <div className="relative z-10 flex items-end justify-center mt-6">
              <div
                className="w-64 h-44 rounded-2xl animate-float-slow flex items-center justify-center"
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.1)',
                }}
              >
                <GraduationCap className="h-14 w-14" style={{ color: 'rgba(255,255,255,0.2)' }} />
              </div>
            </div>
          </div>

          {/* Mobile branding */}
          <div
            className="lg:hidden relative px-6 pt-8 pb-10 overflow-hidden"
            style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)' }}
          >
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-3">
                <div
                  className="h-9 w-9 rounded-lg flex items-center justify-center"
                  style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.2)' }}
                >
                  <GraduationCap className="h-5 w-5 text-white" />
                </div>
                <span className="font-bold text-white">School ERP</span>
              </div>
              <h1 className="text-2xl font-extrabold text-white leading-tight">Welcome back</h1>
              <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.8)' }}>
                Smart management for your school.
              </p>
            </div>
          </div>

          {/* RIGHT — Login Form */}
          <div className="bg-white dark:bg-gray-900 flex items-center justify-center p-8 sm:p-12 relative">
            {/* Theme toggle */}
            <button
              onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
              className="absolute top-4 right-4 p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark'
                ? <Sun className="h-4 w-4 text-amber-400" />
                : <Moon className="h-4 w-4 text-gray-400" />
              }
            </button>

            <div className="w-full max-w-sm">
              <div className="mb-8">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Welcome back</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Sign in to your account</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                    Email address
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent placeholder-gray-400 dark:placeholder-gray-500"
                    placeholder="admin@schoolerp.com"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent placeholder-gray-400 dark:placeholder-gray-500"
                    placeholder="••••••••"
                    required
                  />
                </div>

                {lockError && (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                    <LockKeyhole className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-red-700 dark:text-red-400">
                      Account locked for 30 minutes due to too many failed attempts.{' '}
                      <span className="font-semibold">Contact your administrator to unlock.</span>
                    </p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all duration-200 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)' }}
                >
                  {loading ? 'Signing in...' : 'Sign in'}
                </button>
              </form>

              <div className="mt-6 text-center space-y-2">
                <p className="text-sm text-indigo-600 dark:text-indigo-400 cursor-pointer hover:text-indigo-800 dark:hover:text-indigo-300 transition-colors">
                  Forgot your password?
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-4">School ERP System v1.0</p>
              </div>
            </div>
          </div>

        </div>
      </main>
    </>
  );
}
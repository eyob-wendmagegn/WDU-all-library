// app/(auth)/login/page.tsx
'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { FaUser, FaIdCard, FaEnvelope, FaArrowRight } from 'react-icons/fa';
import { useTranslation } from '@/lib/i18n';
import api from '@/lib/api';
import AuthBackground from '@/components/AuthBackground';

export default function FirstLogin() {
  const { t } = useTranslation();

  const tx = (key: string, fallback: string) => {
    const val = t(key);
    return !val || val === key ? fallback : val;
  };

  const [creds, setCreds] = useState({ username: '', email: '', id: '' });
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');

    try {
      const res = await api.post('/auth/first-login', creds);
      localStorage.setItem('changeToken', res.data.token);
      router.push('/change-password');
    } catch (err: any) {
      setMsg(err.response?.data?.message || tx('error', 'An error occurred'));
    } finally {
      setLoading(false);
    }
  };

  const handleIdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (value.length <= 10) {
      setCreds({ ...creds, id: value });
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full flex items-center justify-center relative overflow-hidden px-4 py-6">
      <AuthBackground />

      <div className="relative z-10 w-full max-w-sm mx-auto">
        <div className="bg-slate-900/60 backdrop-blur-xl rounded-2xl shadow-2xl overflow-hidden border border-white/20">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3.5">
            <h2 className="text-lg font-bold text-white flex items-center gap-3">
              <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
                <FaUser className="text-white text-sm" />
              </div>
              {tx('activateAccount', 'Activate Account')}
            </h2>
          </div>

          <div className="p-5">
            {msg && (
              <div className="mb-4 animate-fadeIn">
                <div
                  className={`p-3 rounded-lg border-l-4 ${
                    msg.toLowerCase().includes('not found') || msg.toLowerCase().includes('taken') || msg.toLowerCase().includes('error')
                      ? 'bg-red-500/20 text-red-200 border-red-400'
                      : 'bg-blue-500/20 text-blue-200 border-blue-400'
                  }`}
                >
                  <p className="font-medium text-sm">{msg}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="group">
                <label className="block text-xs font-semibold text-white mb-1 flex items-center gap-2">
                  <FaUser className="text-cyan-400" />
                  {tx('username', 'Username')}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder={tx('enterUsername', 'Enter your username')}
                    className="w-full px-3 py-2.5 pl-10 text-sm bg-white/10 border border-white/20 rounded-lg focus:outline-none focus:ring-1 focus:ring-cyan-400/60 focus:border-cyan-400 transition-all text-white placeholder-gray-300"
                    value={creds.username}
                    onChange={(e) => setCreds({ ...creds, username: e.target.value })}
                    required
                    disabled={loading}
                  />
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300 text-sm">
                    <FaUser />
                  </div>
                </div>
              </div>

              <div className="group">
                <label className="block text-xs font-semibold text-white mb-1 flex items-center gap-2">
                  <FaEnvelope className="text-cyan-400" />
                  {tx('email', 'Email')}
                </label>
                <div className="relative">
                  <input
                    type="email"
                    placeholder={tx('enterEmail', 'name@example.com')}
                    className="w-full px-3 py-2.5 pl-10 text-sm bg-white/10 border border-white/20 rounded-lg focus:outline-none focus:ring-1 focus:ring-cyan-400/60 focus:border-cyan-400 transition-all text-white placeholder-gray-300"
                    value={creds.email}
                    onChange={(e) => setCreds({ ...creds, email: e.target.value })}
                    required
                    disabled={loading}
                  />
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300 text-sm">
                    <FaEnvelope />
                  </div>
                </div>
              </div>

              <div className="group">
                <label className="block text-xs font-semibold text-white mb-1 flex items-center gap-2">
                  <FaIdCard className="text-cyan-400" />
                  {tx('id', 'ID')}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder={tx('enterId', 'Enter your ID')}
                    className="w-full px-3 py-2.5 pl-10 pr-12 text-sm bg-white/10 border border-white/20 rounded-lg font-mono focus:outline-none focus:ring-1 focus:ring-cyan-400/60 focus:border-cyan-400 transition-all text-white placeholder-gray-300"
                    value={creds.id}
                    onChange={handleIdChange}
                    maxLength={10}
                    required
                    disabled={loading}
                  />
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300 text-sm">
                    <FaIdCard />
                  </div>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-300">
                    {creds.id.length}/10
                  </div>
                </div>
                <p className="text-xs text-gray-300/80 mt-1">
                  {tx('idMaxLength', 'Maximum 10 characters (letters or numbers)')}
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold py-2.5 text-sm rounded-lg transition-all shadow-md hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>{tx('checking', 'Checking...')}</span>
                  </>
                ) : (
                  <>
                    <span>{tx('activate', 'Activate')}</span>
                    <FaArrowRight className="text-xs" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-4 pt-4 border-t border-white/15">
              <p className="text-center text-xs text-gray-200">
                {tx('alreadySetPassword', 'Already set password?')}{' '}
                <Link
                  href="/login-normal"
                  className="text-cyan-300 hover:text-cyan-200 font-semibold hover:underline"
                >
                  {tx('loginHere', 'Login here')}
                </Link>
              </p>
            </div>

            <div className="mt-3 pt-3 border-t border-white/15 text-center">
              <p className="text-xs text-gray-300/80">
                {tx('copyright', 'Woldia University Library System © 2025')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

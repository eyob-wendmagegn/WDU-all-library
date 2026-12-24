// app/(auth)/login-normal/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { FaUser, FaLock, FaEye, FaEyeSlash, FaEnvelope, FaKey, FaArrowLeft } from 'react-icons/fa';
import { useTranslation } from '@/lib/i18n';
import api, { setAuthToken } from '@/lib/api';
import AuthBackground from '@/components/AuthBackground';
import { clearHeaderCache } from '@/components/Header';

export default function NormalLogin() {
  const { t } = useTranslation();

  const tx = (key: string, fallback: string) => {
    const val = t(key);
    return !val || val === key ? fallback : val;
  };

  const [view, setView] = useState<'login' | 'email' | 'otp'>('login');
  const [creds, setCreds] = useState({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  // Clear any old session cleanly
  useEffect(() => {
    clearHeaderCache();
    localStorage.removeItem('token');
    localStorage.removeItem('id');
    localStorage.removeItem('role');
    localStorage.removeItem('name');
    setAuthToken(null);
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');

    try {
      const res = await api.post('/auth/login', creds);
      const { token, id, role, name } = res.data;

      setAuthToken(token);
      localStorage.setItem('token', token);
      if (id) localStorage.setItem('id', id);
      localStorage.setItem('role', role);
      localStorage.setItem('name', name);

      const path = role === 'admin' ? '/admin' : `/${role}`;
      router.push(path);
    } catch (err: any) {
      setMsg(err.response?.data?.message || tx('loginFailed', 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');

    try {
      await api.post('/auth/forgot-password', { email: resetEmail });
      setMsg(tx('otpSent', 'OTP sent successfully to your email.'));
      setView('otp');
    } catch (err: any) {
      setMsg(err.response?.data?.message || tx('failedToSendOtp', 'Failed to send OTP.'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');

    try {
      const res = await api.post('/auth/verify-otp', { email: resetEmail, otp });
      localStorage.setItem('changeToken', res.data.token);
      setMsg(tx('otpVerified', 'OTP Verified! Redirecting...'));
      setTimeout(() => {
        router.push('/change-password');
      }, 900);
    } catch (err: any) {
      setMsg(err.response?.data?.message || tx('invalidOtp', 'Invalid or expired OTP.'));
    } finally {
      setLoading(false);
    }
  };

  const renderLoginForm = () => (
    <form onSubmit={handleLoginSubmit} className="space-y-4">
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
          <FaLock className="text-cyan-400" />
          {tx('password', 'Password')}
        </label>
        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder={tx('enterPassword', 'Enter your password')}
            className="w-full px-3 py-2.5 pl-10 pr-10 text-sm bg-white/10 border border-white/20 rounded-lg focus:outline-none focus:ring-1 focus:ring-cyan-400/60 focus:border-cyan-400 transition-all text-white placeholder-gray-300"
            value={creds.password}
            onChange={(e) => setCreds({ ...creds, password: e.target.value })}
            required
            disabled={loading}
          />
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300 text-sm">
            <FaLock />
          </div>
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 hover:text-white transition-colors"
            aria-label={showPassword ? tx('hidePassword', 'Hide password') : tx('showPassword', 'Show password')}
          >
            {showPassword ? <FaEyeSlash className="text-sm" /> : <FaEye className="text-sm" />}
          </button>
        </div>
        <div className="flex justify-end mt-1.5">
          <button
            type="button"
            onClick={() => {
              setMsg('');
              setView('email');
            }}
            className="text-xs text-cyan-300 hover:text-cyan-200 font-medium hover:underline"
          >
            {tx('forgotPassword', 'Forgot Password?')}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold py-2.5 text-sm rounded-lg transition-all shadow-md hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            <span>{tx('authenticating', 'Authenticating...')}</span>
          </>
        ) : (
          <span>{tx('signIn', 'Sign In')}</span>
        )}
      </button>
    </form>
  );

  const renderEmailForm = () => (
    <form onSubmit={handleSendOtp} className="space-y-4">
      <p className="text-gray-200 text-xs text-center">
        {tx('enterEmailDesc', 'Enter your registered email address to receive a verification code.')}
      </p>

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
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            required
            disabled={loading}
          />
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300 text-sm">
            <FaEnvelope />
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold py-2.5 text-sm rounded-lg transition-all shadow-md disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            <span>{tx('sending', 'Sending...')}</span>
          </>
        ) : (
          <span>{tx('sendOtp', 'Send OTP')}</span>
        )}
      </button>

      <div className="text-center">
        <button
          type="button"
          onClick={() => {
            setMsg('');
            setView('login');
          }}
          className="text-xs text-gray-300 hover:text-white font-medium inline-flex items-center gap-1"
        >
          <FaArrowLeft size={10} /> {tx('backToLogin', 'Back to Login')}
        </button>
      </div>
    </form>
  );

  const renderOtpForm = () => (
    <form onSubmit={handleVerifyOtp} className="space-y-4">
      <p className="text-gray-200 text-xs text-center">
        {tx('enterOtpDesc', `Enter the 6-digit code sent to ${resetEmail}`)}
      </p>

      <div className="group">
        <label className="block text-xs font-semibold text-white mb-1 flex items-center gap-2">
          <FaKey className="text-cyan-400" />
          {tx('otp', 'One-Time Password')}
        </label>
        <div className="relative">
          <input
            type="text"
            placeholder="123456"
            className="w-full px-3 py-2.5 pl-10 text-sm bg-white/10 border border-white/20 rounded-lg focus:outline-none focus:ring-1 focus:ring-cyan-400/60 focus:border-cyan-400 transition-all text-white placeholder-gray-300 tracking-widest text-center"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
            required
            maxLength={6}
            disabled={loading}
          />
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300 text-sm">
            <FaKey />
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-gradient-to-r from-green-600 to-teal-600 hover:from-green-500 hover:to-teal-500 text-white font-semibold py-2.5 text-sm rounded-lg transition-all shadow-md disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            <span>{tx('verifying', 'Verifying...')}</span>
          </>
        ) : (
          <span>{tx('verifyOtp', 'Verify OTP')}</span>
        )}
      </button>

      <div className="text-center">
        <button
          type="button"
          onClick={() => {
            setMsg('');
            setView('email');
          }}
          className="text-xs text-gray-300 hover:text-white font-medium inline-flex items-center gap-1"
        >
          <FaArrowLeft size={10} /> {tx('changeEmail', 'Change Email')}
        </button>
      </div>
    </form>
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full flex items-center justify-center px-4 py-6 relative overflow-hidden">
      <AuthBackground />

      <div className="relative z-10 w-full max-w-sm mx-auto">
        <div className="bg-slate-900/60 backdrop-blur-xl rounded-2xl shadow-2xl overflow-hidden border border-white/20">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3.5">
            <h2 className="text-lg font-bold text-white flex items-center gap-3">
              <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
                <FaUser className="text-white text-sm" />
              </div>
              {view === 'login'
                ? tx('login', 'Login')
                : view === 'email'
                ? tx('resetPassword', 'Reset Password')
                : tx('verify', 'Verify Identity')}
            </h2>
          </div>

          <div className="p-5">
            {msg && (
              <div className="mb-4 animate-fadeIn">
                <div
                  className={`p-3 rounded-lg border-l-4 ${
                    msg.toLowerCase().includes('sent') || msg.toLowerCase().includes('verified')
                      ? 'bg-green-500/20 text-green-200 border-green-400'
                      : 'bg-red-500/20 text-red-200 border-red-400'
                  }`}
                >
                  <p className="font-medium text-sm">{msg}</p>
                </div>
              </div>
            )}

            <div className="animate-fadeIn">
              {view === 'login' && renderLoginForm()}
              {view === 'email' && renderEmailForm()}
              {view === 'otp' && renderOtpForm()}
            </div>

            {view === 'login' && (
              <div className="mt-4 pt-4 border-t border-white/15">
                <p className="text-center text-xs text-gray-200">
                  {tx('firstTime', 'First time accessing the system?')}{' '}
                  <Link
                    href="/login"
                    className="text-cyan-300 hover:text-cyan-200 font-semibold hover:underline"
                  >
                    {tx('setPasswordHere', 'Set your password here')}
                  </Link>
                </p>
              </div>
            )}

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

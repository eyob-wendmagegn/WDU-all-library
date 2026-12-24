// app/(auth)/change-password/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FaLock, FaKey, FaCheckCircle, FaEye, FaEyeSlash } from 'react-icons/fa';
import { useTranslation } from '@/lib/i18n';
import api from '@/lib/api';
import AuthBackground from '@/components/AuthBackground';

export default function ChangePassword() {
  const { t } = useTranslation();

  const tx = (key: string, fallback: string) => {
    const val = t(key);
    return !val || val === key ? fallback : val;
  };

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('changeToken');
    if (!token) {
      router.replace('/login');
    }
  }, [router]);

  useEffect(() => {
    let strength = 0;
    if (newPassword.length >= 6) strength += 1;
    if (newPassword.length >= 8) strength += 1;
    if (/[A-Z]/.test(newPassword)) strength += 1;
    if (/[0-9]/.test(newPassword)) strength += 1;
    if (/[^A-Za-z0-9]/.test(newPassword)) strength += 1;
    setPasswordStrength(strength);
  }, [newPassword]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      setMsg(tx('passwordMinLength', 'Password must be 6+ characters'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setMsg(tx('passwordsDoNotMatch', 'Passwords do not match'));
      return;
    }

    setLoading(true);
    const token = localStorage.getItem('changeToken');

    if (!token) {
      setMsg(tx('sessionExpired', 'Session expired. Please try again.'));
      setLoading(false);
      return;
    }

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));

      await api.post('/auth/change-password', {
        username: payload.username,
        id: payload.userId,
        newPassword,
        confirmPassword,
      });

      localStorage.removeItem('changeToken');
      setMsg(tx('passwordChanged', 'Password changed! Redirecting...'));
      setTimeout(() => router.push('/login-normal'), 1200);
    } catch (err: any) {
      setMsg(err.response?.data?.message || tx('changePasswordFailed', 'Failed to change password'));
    } finally {
      setLoading(false);
    }
  };

  const getStrengthColor = (strength: number) => {
    if (strength <= 1) return 'bg-red-500';
    if (strength <= 3) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const getStrengthText = (strength: number) => {
    if (strength <= 1) return tx('veryWeak', 'Very Weak');
    if (strength <= 2) return tx('weak', 'Weak');
    if (strength <= 3) return tx('medium', 'Medium');
    if (strength <= 4) return tx('strong', 'Strong');
    return tx('veryStrong', 'Very Strong');
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full flex items-center justify-center relative overflow-hidden px-4 py-6">
      <AuthBackground />

      <div className="relative z-10 w-full max-w-sm mx-auto">
        <div className="bg-slate-900/60 backdrop-blur-xl rounded-2xl shadow-2xl overflow-hidden border border-white/20">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3.5">
            <h2 className="text-lg font-bold text-white flex items-center gap-3">
              <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
                <FaLock className="text-white text-sm" />
              </div>
              {tx('setYourPassword', 'Set Your Password')}
            </h2>
          </div>

          <div className="p-5">
            {msg && (
              <div className="mb-4 animate-fadeIn">
                <div
                  className={`p-3 rounded-lg border-l-4 ${
                    msg.toLowerCase().includes('changed') || msg.toLowerCase().includes('success')
                      ? 'bg-green-500/20 text-green-200 border-green-400'
                      : 'bg-red-500/20 text-red-200 border-red-400'
                  }`}
                >
                  <p className="font-medium text-sm">{msg}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="group">
                <label className="block text-xs font-semibold text-white mb-1 flex items-center gap-2">
                  <FaKey className="text-cyan-400" />
                  {tx('newPassword', 'New Password')}
                  {newPassword && (
                    <span className="ml-auto text-[11px] font-medium px-2 py-0.5 rounded bg-white/15 text-white">
                      {getStrengthText(passwordStrength)}
                    </span>
                  )}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder={tx('newPassword', 'New Password')}
                    className="w-full px-3 py-2.5 pl-10 pr-10 text-sm bg-white/10 border border-white/20 rounded-lg focus:outline-none focus:ring-1 focus:ring-cyan-400/60 focus:border-cyan-400 transition-all text-white placeholder-gray-300"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={6}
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

                {newPassword && (
                  <div className="mt-2">
                    <div className="flex gap-1 mb-1">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <div
                          key={i}
                          className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                            i <= passwordStrength ? getStrengthColor(passwordStrength) : 'bg-white/20'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="text-xs text-gray-300 flex justify-between">
                      <span>{tx('minChars', 'Minimum 6 characters')}</span>
                      <span>{newPassword.length}/50</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="group">
                <label className="block text-xs font-semibold text-white mb-1 flex items-center gap-2">
                  <FaCheckCircle className="text-cyan-400" />
                  {tx('confirmPassword', 'Confirm Password')}
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder={tx('confirmPassword', 'Confirm Password')}
                    className="w-full px-3 py-2.5 pl-10 pr-10 text-sm bg-white/10 border border-white/20 rounded-lg focus:outline-none focus:ring-1 focus:ring-cyan-400/60 focus:border-cyan-400 transition-all text-white placeholder-gray-300"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    disabled={loading}
                  />
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300 text-sm">
                    <FaCheckCircle />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 hover:text-white transition-colors"
                    aria-label={showConfirmPassword ? tx('hidePassword', 'Hide password') : tx('showPassword', 'Show password')}
                  >
                    {showConfirmPassword ? <FaEyeSlash className="text-sm" /> : <FaEye className="text-sm" />}
                  </button>
                </div>

                {confirmPassword && (
                  <p className={`mt-1.5 text-xs font-medium ${newPassword === confirmPassword ? 'text-green-400' : 'text-red-400'}`}>
                    {newPassword === confirmPassword
                      ? `✓ ${tx('passwordsMatch', 'Passwords match')}`
                      : `✗ ${tx('passwordsDoNotMatch', 'Passwords do not match')}`}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold py-2.5 text-sm rounded-lg transition-all shadow-md hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>{tx('settingPassword', 'Setting Password...')}</span>
                  </>
                ) : (
                  <span>{tx('setAndContinue', 'Set Password & Continue')}</span>
                )}
              </button>
            </form>

            <div className="mt-4 pt-3 border-t border-white/15 text-center">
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

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { UserProfile } from '../types/valuation';
import { loginUser, loginAdmin } from '../services/api';
import { Lock, User, Eye, EyeOff, AlertCircle, ArrowRight, LayoutGrid, ShieldCheck, UserCheck, HelpCircle, X } from 'lucide-react';
import { CollegeLogo } from './Logos/CollegeLogo';
import { NaacLogo } from './Logos/NaacLogo';
import { SittingArrangementView } from './SittingArrangementView';

interface LoginViewProps {
  onLogin: (user: UserProfile) => void;
  onAdminClick?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin }) => {
  const [mainTab, setMainTab] = useState<'valuation' | 'sitting'>('valuation');
  const [valuationRole, setValuationRole] = useState<'staff' | 'admin'>('staff');

  // Central Valuation login form state
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const id = loginId.trim();
    const pass = password.trim();

    if (!id || !pass) {
      setErrorMessage('Please enter both Login ID and Password.');
      return;
    }

    setIsLoading(true);
    try {
      if (valuationRole === 'admin') {
        const res = await loginAdmin(id, pass);
        if (res.success && res.user) {
          onLogin(res.user);
        } else {
          setErrorMessage(res.message || 'Invalid Admin ID or Password.');
        }
      } else {
        const res = await loginUser(id, pass);
        if (res.success && res.user) {
          onLogin(res.user);
        } else {
          setErrorMessage(res.message || 'Invalid Staff ID or Password.');
        }
      }
    } catch {
      setErrorMessage('Authentication error. Please check your network connection.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-8 font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Top Main Portal Selection Tabs */}
      <div className="w-full max-w-md flex items-center justify-center gap-3 mb-6 bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
        <button
          type="button"
          onClick={() => setMainTab('valuation')}
          className={`flex-1 py-3 px-4 text-xs font-bold rounded-lg transition-all duration-200 flex items-center justify-center gap-2 ${
            mainTab === 'valuation'
              ? 'bg-slate-900 text-white shadow-md'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Central Valuation</span>
        </button>

        <button
          type="button"
          onClick={() => setMainTab('sitting')}
          className={`flex-1 py-3 px-4 text-xs font-bold rounded-lg transition-all duration-200 flex items-center justify-center gap-2 ${
            mainTab === 'sitting'
              ? 'bg-slate-900 text-white shadow-md'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <LayoutGrid className="w-4 h-4 text-emerald-400" />
          <span>Seating Arrangement</span>
        </button>
      </div>

      {mainTab === 'sitting' ? (
        <SittingArrangementView onBackToLogin={() => setMainTab('valuation')} />
      ) : (
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xl transition-all duration-300">
          {/* Institutional Header with Logos */}
          <div className="px-6 py-6 border-b border-slate-100 text-center bg-gradient-to-b from-slate-50 to-white">
            <div className="flex items-center justify-between gap-4 mb-3 px-2">
              <div className="flex-shrink-0 bg-white p-1 rounded-xl shadow-xs border border-slate-100">
                <CollegeLogo size={44} />
              </div>
              <div className="flex-1 text-center">
                <span className="inline-block text-[10px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 mb-1">
                  NAAC A Grade Accredited
                </span>
                <h1 className="text-sm font-extrabold text-slate-900 tracking-wide uppercase">
                  JAYA SAKTHI CENTRAL VALUATION
                </h1>
              </div>
              <div className="flex-shrink-0 bg-white p-1 rounded-xl shadow-xs border border-slate-100">
                <NaacLogo size={40} variant="seal" />
              </div>
            </div>
            <p className="text-xs font-medium text-slate-500">
              NAAC 'A' Grade • Faculty Evaluation Portal
            </p>
          </div>

          {/* Role Sub-Tabs (Staff vs Admin) */}
          <div className="p-4 bg-slate-50/80 border-b border-slate-200 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setValuationRole('staff');
                setErrorMessage('');
                setLoginId('');
                setPassword('');
              }}
              className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg transition flex items-center justify-center gap-1.5 ${
                valuationRole === 'staff'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Staff Portal</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setValuationRole('admin');
                setErrorMessage('');
                setLoginId('');
                setPassword('');
              }}
              className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg transition flex items-center justify-center gap-1.5 ${
                valuationRole === 'admin'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Admin Panel</span>
            </button>
          </div>

          {/* Login Form Body */}
          <div className="p-7">
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                  <span className="leading-tight font-medium">{errorMessage}</span>
                </div>
              )}

              <div>
                <label htmlFor="login-id" className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                  {valuationRole === 'admin' ? 'Admin ID' : 'Staff ID'}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-id"
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    placeholder={valuationRole === 'admin' ? 'Enter Admin ID' : 'Enter Staff ID'}
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-xs border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-slate-900 bg-slate-50/50 transition"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-pass" className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(true)}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 transition"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 text-xs border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-slate-900 bg-slate-50/50 transition"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 mt-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs shadow-md flex items-center justify-center gap-2 transition"
              >
                <span>{isLoading ? 'Signing In...' : `Sign In (${valuationRole === 'admin' ? 'Admin' : 'Staff'})`}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Forgot Password Instructional Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-50 text-blue-700 rounded-xl">
                  <HelpCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Password Recovery Instructions</h3>
                  <p className="text-[11px] text-slate-500">Jaya Sakthi Central Valuation Cell</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <p className="font-semibold text-slate-800">
                To reset your password or recover your account, please contact the Central Valuation Administrator:
              </p>
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1.5 font-mono text-[11px]">
                <div className="text-slate-900 font-bold">Camp Control Officer / System Admin</div>
                <div>Email: admin.valuation@jayasakthi.edu.in</div>
                <div>Office: Central Valuation Cell, Admin Block</div>
              </div>
              <p className="text-[11px] text-slate-500">
                Please provide your official staff ID card or Department ID when requesting assistance from the IT Helpdesk.
              </p>
            </div>

            <div className="mt-6 pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-sm transition"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Professional Footer */}
      <footer className="mt-8 text-center text-xs font-medium text-slate-500 tracking-wide">
        Jaya Group of Engineering Colleges • Central Valuation Cell
      </footer>
    </div>
  );
};

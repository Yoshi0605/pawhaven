'use client';

import React, { useEffect, useState } from 'react';
import { LogOut, UserCheck, X } from 'lucide-react';
import { useAccount } from './AccountProvider';

export default function AccountModal() {
  const {
    activeAccount,
    demoProfiles,
    accountModalOpen,
    setAccountModalOpen,
    signInWithGoogle,
    signInWithDemo,
    switchDemoProfile,
    signOutAccount,
  } = useAccount();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!accountModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountModalOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [accountModalOpen, setAccountModalOpen]);

  if (!accountModalOpen) return null;

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await signInWithDemo(name, email);
      setName('');
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create test profile.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) setAccountModalOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Account and Profile"
        className="animate-sheet-in w-full max-w-md bg-white border border-stone-200 rounded-2xl shadow-xl p-6 relative"
      >
        <button
          type="button"
          onClick={() => setAccountModalOpen(false)}
          aria-label="Close account modal"
          className="absolute top-4 right-4 p-2 text-stone-400 hover:text-stone-700 rounded-lg transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-xl font-bold text-stone-900">Your Pawhaven Account</h2>
        <p className="text-sm text-stone-600 mt-1">
          Keep your rescue reports and adoption applications private to your profile and updated in real time.
        </p>

        {activeAccount && (
          <div className="mt-5 p-4 bg-stone-50 border border-stone-200 rounded-lg flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-stone-900 truncate">{activeAccount.name}</div>
              <div className="text-xs text-stone-500 truncate">
                {activeAccount.email} · {activeAccount.type === 'google' ? 'Google Synced' : 'Guest Profile'}
              </div>
            </div>
            <button
              type="button"
              onClick={signOutAccount}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 hover:text-red-700 bg-white border border-stone-200 rounded-md transition-colors shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        )}

        <div className="mt-5 space-y-4">
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            Continue with Google
          </button>

          <div className="relative flex py-1 items-center">
            <div className="grow border-t border-stone-200" />
            <span className="shrink mx-3 text-xs text-stone-400">or use any test or guest email</span>
            <div className="grow border-t border-stone-200" />
          </div>

          <form onSubmit={handleDemoSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Alex Rivera"
                required
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Guest or Test Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. alex.test@gmail.com"
                required
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              Use Guest Profile
            </button>
          </form>

          {demoProfiles.length > 0 && (
            <div className="pt-2 border-t border-stone-100">
              <div className="text-xs font-medium text-stone-500 mb-2">Switch saved profiles</div>
              <div className="flex flex-wrap gap-2">
                {demoProfiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => switchDemoProfile(p.id)}
                    className={`px-3 py-1.5 text-xs rounded-md border transition-colors ${
                      activeAccount?.id === p.id
                        ? 'bg-emerald-50 border-emerald-700 text-emerald-800 font-medium'
                        : 'bg-white border-stone-200 text-stone-600 hover:border-stone-300'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
        </div>
      </div>
    </div>
  );
}

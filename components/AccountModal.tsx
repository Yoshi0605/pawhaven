'use client';

import React, { useEffect, useState } from 'react';
import { LogOut, UserCheck, X } from 'lucide-react';
import { useAccount } from './AccountProvider';
import { useLanguage } from './LanguageProvider';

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
  const { lang } = useLanguage();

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
      setError(
        err instanceof Error
          ? err.message
          : lang === 'fil'
            ? 'Nakansela o nabigo ang Google sign-in.'
            : 'Google sign-in was cancelled or failed.',
      );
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
      setError(
        err instanceof Error
          ? err.message
          : lang === 'fil'
            ? 'Hindi nagawa ang guest profile.'
            : 'Could not create test profile.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) setAccountModalOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Account and Profile"
        className="animate-sheet-in w-full max-w-md bg-white border border-stone-300 rounded-2xl shadow-2xl p-6 relative"
      >
        <button
          type="button"
          onClick={() => setAccountModalOpen(false)}
          aria-label="Close account modal"
          className="absolute top-4 right-4 p-2 text-stone-600 hover:text-stone-900 rounded-lg transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-xl font-bold text-stone-900">
          {lang === 'fil' ? 'Iyong Pawhaven Account' : 'Your Pawhaven Account'}
        </h2>
        <p className="text-sm text-stone-700 mt-1">
          {lang === 'fil'
            ? 'Panatilihing pribado ang iyong mga ulat at makatanggap ng live na update kapag sinuri ito ng staff.'
            : 'Keep your stray reports private to your profile and receive live updates as staff review them.'}
        </p>

        {activeAccount && (
          <div className="mt-5 p-4 bg-stone-100 border border-stone-300 rounded-lg flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-sm font-bold text-stone-900 truncate">{activeAccount.name}</div>
              <div className="text-xs text-stone-700 truncate">
                {activeAccount.email} · {activeAccount.type === 'google' ? 'Google Synced' : 'Guest Profile'}
              </div>
            </div>
            <button
              type="button"
              onClick={signOutAccount}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-stone-800 hover:text-red-700 bg-white border border-stone-300 rounded-md transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {lang === 'fil' ? 'Mag-sign Out' : 'Sign Out'}
            </button>
          </div>
        )}

        <div className="mt-5 space-y-4">
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 bg-[#22133B] hover:bg-[#311C54] text-white text-sm font-semibold rounded-lg transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            {lang === 'fil' ? 'Magpatuloy gamit ang Google' : 'Continue with Google'}
          </button>

          <div className="relative flex py-1 items-center">
            <div className="grow border-t border-zinc-300" />
            <span className="shrink mx-3 text-xs font-medium text-zinc-700">
              {lang === 'fil' ? 'o gumamit ng kahit anong test email' : 'or use any test or guest email'}
            </span>
            <div className="grow border-t border-zinc-300" />
          </div>

          <form onSubmit={handleDemoSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-800 mb-1">
                {lang === 'fil' ? 'Buong Pangalan' : 'Full Name'}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Alex Rivera"
                required
                className="w-full px-3 py-2 text-sm border border-zinc-400 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-violet-700 focus:border-violet-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-800 mb-1">
                {lang === 'fil' ? 'Guest o Test Email' : 'Guest or Test Email'}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. alex.test@gmail.com"
                required
                className="w-full px-3 py-2 text-sm border border-zinc-400 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-violet-700 focus:border-violet-700"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full px-4 py-2.5 bg-violet-800 hover:bg-violet-900 text-white text-sm font-semibold rounded-lg transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              {lang === 'fil' ? 'Gamitin ang Guest Profile' : 'Use Guest Profile'}
            </button>
          </form>

          {demoProfiles.length > 0 && (
            <div className="pt-2 border-t border-zinc-200">
              <div className="text-xs font-semibold text-zinc-700 mb-2">
                {lang === 'fil' ? 'Lumipat ng naka-save na profile' : 'Switch saved profiles'}
              </div>
              <div className="flex flex-wrap gap-2">
                {demoProfiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => switchDemoProfile(p.id)}
                    className={`px-3 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                      activeAccount?.id === p.id
                        ? 'bg-violet-50 border-violet-700 text-violet-950 font-semibold'
                        : 'bg-white border-zinc-300 text-zinc-800 hover:border-zinc-500'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && <p className="text-xs text-red-700 font-semibold">{error}</p>}
        </div>
      </div>
    </div>
  );
}

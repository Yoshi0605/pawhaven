'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { LogOut, ShieldCheck, UserCheck, X } from 'lucide-react';
import { OPS_ROLE_LABELS } from '@/lib/utils';
import { useAccount } from './AccountProvider';

export default function AccountModal() {
  const {
    activeAccount,
    opsRole,
    accountModalOpen,
    setAccountModalOpen,
    signInWithGoogle,
    signOutAccount,
  } = useAccount();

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
        err instanceof Error ? err.message : 'Google sign-in was cancelled or could not complete.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#23332C]/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) setAccountModalOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pawhaven Account Verification"
        className="animate-sheet-in w-full max-w-md bg-white border border-[#E3E1DA] rounded-2xl shadow-xl p-6 relative"
      >
        <button
          type="button"
          onClick={() => setAccountModalOpen(false)}
          aria-label="Close account modal"
          className="absolute top-4 right-4 p-2 text-[#54625B] hover:text-[#23332C] rounded-lg transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-xs font-semibold uppercase tracking-wider text-[#3E6F58]">
          Verified Identity &amp; Multi-Device Sync
        </div>
        <h2 className="text-xl font-semibold text-[#23332C] mt-1">Your Pawhaven Account</h2>
        <p className="text-sm text-[#54625B] mt-1.5 leading-relaxed">
          Emergency stray reports work immediately without signing in. Sign in with a verified Google
          account to sync cases across devices, apply for permanent adoption, or manage RA 10173
          privacy requests.
        </p>

        {activeAccount ? (
          <div className="mt-5 space-y-4">
            <div className="p-4 bg-[#FAF8F4] border border-[#E3E1DA] rounded-xl flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#23332C] truncate">
                  {activeAccount.name}
                </div>
                <div className="text-xs text-[#54625B] truncate mt-0.5">
                  {activeAccount.email}
                </div>
                <div className="text-[11px] font-mono text-[#3E6F58] mt-1">
                  {opsRole ? `${OPS_ROLE_LABELS[opsRole]} · Verified` : 'Community Member · Verified'}
                </div>
              </div>
              <button
                type="button"
                onClick={signOutAccount}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#54625B] hover:text-[#923B3B] bg-white border border-[#D4D2CA] rounded-md transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>

            {opsRole && (
              <Link
                href="/admin"
                onClick={() => setAccountModalOpen(false)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#23332C] hover:bg-[#2F443B] text-white text-sm font-semibold rounded-lg transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-[#B4D1BF]" />
                Open Operations Dashboard ({OPS_ROLE_LABELS[opsRole]})
              </Link>
            )}
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="w-full flex items-center justify-center gap-2.5 px-4 py-3 bg-[#3E6F58] hover:bg-[#315946] text-white text-sm font-semibold rounded-lg transition-all duration-200 disabled:opacity-60 cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              {busy ? 'Verifying Google Account...' : 'Continue with Google'}
            </button>

            <div className="p-3.5 rounded-lg bg-[#FAF8F4] border border-[#E3E1DA] text-xs text-[#54625B] leading-relaxed">
              <strong className="text-[#23332C]">Coordinators &amp; Partner Vets:</strong> Sign in
              with your authorized Google email to open Rescue Dispatch, Medical Compliance, or Super
              Admin governance tools at <span className="font-mono">/admin</span>.
            </div>
          </div>
        )}

        {error && <p className="mt-3 text-xs text-[#923B3B] font-semibold">{error}</p>}
      </div>
    </div>
  );
}

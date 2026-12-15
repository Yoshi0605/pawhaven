'use client';

import React, { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { CheckCircle2, Search, Shield } from 'lucide-react';
import { db } from '@/lib/firebase';
import { TrackingEntry } from '@/lib/types';
import {
  ADOPTION_STATUS_META,
  formatTimestamp,
  REPORT_STATUS_META,
} from '@/lib/utils';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { useAccount } from './AccountProvider';

const REPORT_FLOW = ['new', 'verified', 'dispatched', 'rescued', 'closed'] as const;
const ADOPTION_FLOW = ['pending', 'screening', 'approved'] as const;

export default function TrackingLookup() {
  const { trackedCodes, addTrackedCode } = useAccount();

  const [inputCode, setInputCode] = useState('');
  const [activeCode, setActiveCode] = useState('');
  const [entry, setEntry] = useState<TrackingEntry | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onJump = (e: Event) => {
      const code = String((e as CustomEvent<string>).detail || '')
        .trim()
        .toUpperCase();
      if (/^(RP|AD)-[A-Z0-9]{6}$/.test(code)) {
        setInputCode(code);
        setActiveCode(code);
        setError('');
      }
    };
    window.addEventListener('pawhaven-track-code', onJump);
    return () => window.removeEventListener('pawhaven-track-code', onJump);
  }, []);

  useEffect(() => {
    if (!activeCode && trackedCodes.length > 0) {
      setActiveCode(trackedCodes[0]);
      setInputCode(trackedCodes[0]);
    }
  }, [trackedCodes.join(','), activeCode]);

  useEffect(() => {
    if (!activeCode) {
      setEntry(null);
      setNotFound(false);
      return;
    }

    const unsub = onSnapshot(
      doc(db, 'tracking', activeCode),
      (snap) => {
        if (snap.exists()) {
          setEntry(snap.data() as TrackingEntry);
          setNotFound(false);
        } else {
          setEntry(null);
          setNotFound(true);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `tracking/${activeCode}`),
    );

    return () => unsub();
  }, [activeCode]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputCode.trim().toUpperCase();
    if (!/^(RP|AD)-[A-Z0-9]{6}$/.test(clean)) {
      setError('Enter a valid case reference such as RP-A1B2C3 or AD-X9Y8Z7.');
      return;
    }
    setError('');
    addTrackedCode(clean);
    setActiveCode(clean);
  };

  const renderTimeline = (current: TrackingEntry) => {
    if (current.kind === 'report') {
      const idx = REPORT_FLOW.indexOf(current.status as (typeof REPORT_FLOW)[number]);
      return (
        <div className="grid sm:grid-cols-5 gap-2.5 mt-5">
          {REPORT_FLOW.map((step, stepIdx) => {
            const meta = REPORT_STATUS_META[step];
            const reached = idx >= stepIdx;
            return (
              <div
                key={step}
                className={`p-3 rounded-lg border text-xs ${
                  reached
                    ? 'bg-emerald-50 border-emerald-700/40 text-[#23332C]'
                    : 'bg-[#FAF8F4] border-stone-200 text-stone-500'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 ${reached ? 'text-[#3E6F58]' : 'text-stone-300'}`}
                  />
                  <span>{meta.label}</span>
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    if (current.status === 'rejected') {
      return (
        <div className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900">
          Application status: <strong>{ADOPTION_STATUS_META.rejected.label}</strong>.{' '}
          {current.summaryNote || ADOPTION_STATUS_META.rejected.description}
        </div>
      );
    }

    const idx = ADOPTION_FLOW.indexOf(current.status as (typeof ADOPTION_FLOW)[number]);
    return (
      <div className="grid sm:grid-cols-3 gap-2.5 mt-5">
        {ADOPTION_FLOW.map((step, stepIdx) => {
          const meta = ADOPTION_STATUS_META[step];
          const reached = idx >= stepIdx;
          return (
            <div
              key={step}
              className={`p-3 rounded-lg border text-xs ${
                reached
                  ? 'bg-emerald-50 border-emerald-700/40 text-[#23332C]'
                  : 'bg-[#FAF8F4] border-stone-200 text-stone-500'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2
                  className={`w-3.5 h-3.5 ${reached ? 'text-[#3E6F58]' : 'text-stone-300'}`}
                />
                <span>{meta.label}</span>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <section id="track" className="py-16 sm:py-20 bg-[#F3F1EB] border-t border-[#E3E1DA]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="bg-white border border-[#E3E1DA] rounded-2xl p-6 sm:p-8 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3E6F58]">
                Active Case Lookup
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#23332C] mt-1">
                Track a Rescue Report or Adoption Screening
              </h2>
              <p className="text-sm text-stone-600 mt-1.5">
                Enter your reference code to check active report and adoption progress across
                devices with zero personal information displayed.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs text-stone-600 shrink-0">
              <Shield className="w-4 h-4 text-[#3E6F58]" />
              <span>Zero-PII Status Projection</span>
            </div>
          </div>

          <form onSubmit={handleLookup} className="mt-6 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value)}
                placeholder="Enter case code (e.g. RP-A1B2C3 or AD-X9Y8Z7)"
                className="w-full pl-10 pr-4 py-2.5 text-sm font-mono uppercase bg-[#FAF8F4] border border-stone-300 rounded-lg text-[#23332C] focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#3E6F58] hover:bg-[#315946] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Check Live Status
            </button>
          </form>

          {error && <p className="mt-2 text-xs text-[#923B3B] font-semibold">{error}</p>}

          {trackedCodes.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-stone-500 font-medium">Recent codes:</span>
              {trackedCodes.slice(0, 6).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setInputCode(code);
                    setActiveCode(code);
                    setError('');
                  }}
                  className={`px-2.5 py-1 rounded border font-mono tabular-nums transition-colors cursor-pointer ${
                    activeCode === code
                      ? 'bg-[#3E6F58] border-[#3E6F58] text-white'
                      : 'bg-[#FAF8F4] border-stone-300 text-[#23332C] hover:border-stone-400'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          )}

          {entry && (
            <div className="mt-6 pt-6 border-t border-stone-200 animate-fade-up">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-mono font-semibold text-[#3E6F58] tabular-nums">
                    {entry.code} · {entry.kind === 'report' ? 'RESCUE REPORT' : 'ADOPTION SCREENING'}
                  </div>
                  <h3 className="text-lg font-semibold text-[#23332C] mt-0.5">{entry.label}</h3>
                </div>
                <div className="text-xs text-stone-500 tabular-nums">
                  Updated {formatTimestamp(entry.updatedAt || entry.createdAt)}
                </div>
              </div>

              {entry.summaryNote && (
                <p className="mt-3 text-sm text-stone-700 bg-[#FAF8F4] border border-stone-200 rounded-lg px-4 py-3">
                  <strong className="text-[#23332C]">Coordinator Update:</strong>{' '}
                  {entry.summaryNote}
                </p>
              )}

              {renderTimeline(entry)}
            </div>
          )}

          {notFound && activeCode && (
            <div className="mt-6 p-4 rounded-xl bg-[#FBF4EE] border border-[#E7D4C5] text-xs text-[#6B4229]">
              No active record found for <span className="font-mono font-semibold">{activeCode}</span>.
              Verify the 6-character code from your submission confirmation.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

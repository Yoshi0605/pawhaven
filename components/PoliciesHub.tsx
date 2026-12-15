'use client';

import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import {
  Building2,
  CheckCircle2,
  FileCheck2,
  Lock,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import { auth, db } from '@/lib/firebase';
import { PrivacyRequestRecord, PrivacyRequestType } from '@/lib/types';
import { formatTimestamp } from '@/lib/utils';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { useAccount } from './AccountProvider';

const POLICY_PILLARS = [
  {
    icon: Building2,
    code: 'RA 8485 / RA 10631 · Animal Welfare',
    title: 'Shelter & Registration Readiness',
    body: 'Prepares formal registration and veterinary coordination prior to facility licensing. All intakes, custody transfers, and sanctuary records are logged.',
  },
  {
    icon: ShieldAlert,
    code: 'RA 9482 · Anti-Rabies Compliance',
    title: 'Vaccination & Containment',
    body: 'Tracks anti-rabies shots, immunization dates, quarantine clearance, and bite history. Adopters confirm annual vaccination and safe containment.',
  },
  {
    icon: Scale,
    code: 'Public Solicitation Safeguard',
    title: 'Advocacy-First Governance: No Live Donations',
    body: 'While formal NGO permits are pending, this platform accepts no online payments or public fundraising. Institutional needs are handled offline.',
  },
  {
    icon: Lock,
    code: 'RA 10173 · Data Privacy Act',
    title: 'Privacy & Role-Based Access',
    body: 'Personal details are protected behind authentication and role-based rules. Public tracking omits personal identifiers, and users can request edits or erasure.',
  },
];

export default function PoliciesHub() {
  const { activeAccount, setAccountModalOpen } = useAccount();

  const [requestType, setRequestType] = useState<PrivacyRequestType>('access');
  const [targetCode, setTargetCode] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [myRequests, setMyRequests] = useState<PrivacyRequestRecord[]>([]);

  useEffect(() => {
    if (!activeAccount || activeAccount.type !== 'google') {
      setMyRequests([]);
      return;
    }

    const q = query(
      collection(db, 'privacy_requests'),
      where('accountId', '==', activeAccount.id),
      orderBy('createdAt', 'desc'),
      limit(10),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMyRequests(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PrivacyRequestRecord, 'id'>),
          })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'privacy_requests'),
    );
    return () => unsub();
  }, [activeAccount?.id, activeAccount?.type]);

  const handleSubmitPrivacy = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitted(false);

    const signedInUser = auth.currentUser;
    if (!signedInUser || !signedInUser.emailVerified) {
      setError('Verified Google Sign-In is required before submitting a data privacy request.');
      return;
    }
    if (details.trim().length < 10) {
      setError('Please describe the records you want accessed, corrected, or deleted (10+ characters).');
      return;
    }

    setBusy(true);
    try {
      await addDoc(collection(db, 'privacy_requests'), {
        accountId: signedInUser.uid,
        accountEmail: (signedInUser.email || '').slice(0, 120),
        requesterName: (signedInUser.displayName || 'Community Member').slice(0, 80),
        requestType,
        targetCode: targetCode.trim().toUpperCase().slice(0, 30),
        details: details.trim().slice(0, 1000),
        status: 'pending',
        resolutionNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setDetails('');
      setTargetCode('');
      setSubmitted(true);
    } catch (err) {
      setError('Could not submit request. Please try again.');
      handleFirestoreError(err, OperationType.CREATE, 'privacy_requests');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="policies" className="py-16 sm:py-24 bg-white border-t border-stone-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="max-w-3xl mb-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#3E6F58]">
            Governance &amp; Pre-Establishment Policies
          </p>
          <h2 className="text-3xl sm:text-4xl font-semibold text-[#23332C] tracking-tight mt-2">
            Built to Prepare Real-World Regulatory Compliance
          </h2>
          <p className="text-stone-700 mt-3 leading-relaxed">
            Pawhaven is a personal welfare initiative, not an informal charity feed. These
            standards govern how reports, medical logs, and personal records are handled.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {POLICY_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.code}
                className="p-6 rounded-2xl bg-[#FAF8F4] border border-stone-200 space-y-2.5"
              >
                <div className="flex items-center gap-2.5 text-xs font-mono font-semibold text-[#3E6F58]">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{pillar.code}</span>
                </div>
                <h3 className="text-lg font-semibold text-[#23332C]">{pillar.title}</h3>
                <p className="text-sm text-stone-700 leading-relaxed">{pillar.body}</p>
              </div>
            );
          })}
        </div>

        {/* RA 10173 Privacy & Governance Action Panel */}
        <div className="mt-12 rounded-2xl border border-stone-200 bg-[#FAF8F4] p-6 sm:p-8 grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#3E6F58]">
              <FileCheck2 className="w-4 h-4" />
              <span>RA 10173 Citizen Rights Portal</span>
            </div>
            <h3 className="text-2xl font-semibold text-[#23332C]">
              Request Record Access, Correction, or Deletion
            </h3>
            <p className="text-sm text-stone-700 leading-relaxed">
              Verified reporters and adoption applicants can formally ask our Super Admin to review,
              rectify, or erase stored personal information. Every administrative action is recorded
              in immutable operational audit logs.
            </p>
            <div className="pt-2 text-xs text-stone-600 space-y-1.5">
              <div>• No automated background checks or AI-approved adoptions</div>
              <div>• No automatic rescue dispatch without human triage</div>
              <div>• No live monetary collection during pre-establishment phase</div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-5 sm:p-6">
            {activeAccount?.type !== 'google' ? (
              <div className="space-y-3">
                <p className="text-sm text-stone-700 leading-relaxed">
                  Sign in with your verified Google account to submit an authenticated RA 10173 data
                  request and monitor its resolution status.
                </p>
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(true)}
                  className="px-4 py-2.5 bg-[#3E6F58] hover:bg-[#315946] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Sign In with Google
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitPrivacy} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Request Type *
                    </label>
                    <select
                      value={requestType}
                      onChange={(e) => setRequestType(e.target.value as PrivacyRequestType)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                    >
                      <option value="access">Data Access Copy</option>
                      <option value="correction">Record Correction</option>
                      <option value="deletion">Data Deletion / Erasure</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Reference Code (Optional)
                    </label>
                    <input
                      type="text"
                      value={targetCode}
                      onChange={(e) => setTargetCode(e.target.value)}
                      placeholder="e.g. RP-A1B2C3 or AD-X9Y8Z7"
                      className="w-full px-3 py-2 text-sm font-mono uppercase border border-stone-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#23332C] mb-1">
                    Request Details *
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Specify the field or case record to access, update, or erase."
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                </div>

                {error && <p className="text-xs text-red-700 font-semibold">{error}</p>}
                {submitted && (
                  <p className="text-xs text-[#3E6F58] font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Privacy request logged and queued for Super Admin review.
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 bg-[#23332C] hover:bg-[#1E352D] text-white text-xs sm:text-sm font-semibold rounded-lg disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? 'Submitting...' : 'Submit Privacy Request'}
                  </button>
                </div>

                {myRequests.length > 0 && (
                  <div className="pt-4 border-t border-stone-200 space-y-2">
                    <div className="text-xs font-semibold text-[#23332C]">
                      Your Submitted Requests
                    </div>
                    {myRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3 rounded-lg bg-[#FAF8F4] border border-stone-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-semibold uppercase text-[#3E6F58]">
                            {req.requestType}
                          </span>
                          {req.targetCode && (
                            <span className="font-mono text-stone-600 ml-2">{req.targetCode}</span>
                          )}
                          <p className="text-stone-700 mt-0.5">{req.details}</p>
                          {req.resolutionNote && (
                            <p className="text-[#23332C] mt-1 font-medium">
                              Resolution: {req.resolutionNote}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono uppercase font-semibold text-[#23332C]">
                            {req.status.replace('_', ' ')}
                          </span>
                          <div className="text-[11px] text-stone-500 tabular-nums">
                            {formatTimestamp(req.updatedAt || req.createdAt)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

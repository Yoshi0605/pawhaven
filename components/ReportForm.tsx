'use client';

import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { CheckCircle2, Copy } from 'lucide-react';
import { db } from '@/lib/firebase';
import { makeDemoAccountId, newTrackingCode, resizeImage, validContact } from '@/lib/utils';
import { useAccount } from './AccountProvider';
import MapPicker from './MapPicker';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';

const YN_OPTIONS = ['Not sure', 'Yes', 'No'] as const;
const URGENCY_OPTIONS = ['Emergency', 'Needs help soon', 'Not urgent'] as const;

const SAFETY_TIPS = [
  ['01. Keep a safe distance', 'Frightened or injured animals may react defensively. Give them space and avoid chasing or cornering them.'],
  ['02. Take a quick photo', 'A clear photo from a safe distance helps our team assess injuries and bring the right carrier.'],
  ['03. Share exact landmarks', 'A street name, nearby shop, or GPS pin helps rescuers reach the animal without delay.'],
];

export default function ReportForm() {
  const { activeAccount, addTrackedCode, signInWithDemo } = useAccount();

  const [species, setSpecies] = useState('Dog');
  const [animalCount, setAnimalCount] = useState('1');
  const [urgency, setUrgency] = useState<'Emergency' | 'Needs help soon' | 'Not urgent'>('Needs help soon');
  const [injured, setInjured] = useState<'Yes' | 'No' | 'Not sure'>('Not sure');
  const [stillThere, setStillThere] = useState<'Yes' | 'No' | 'Not sure'>('Not sure');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');

  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');

  const [reporterName, setReporterName] = useState(activeAccount?.name || '');
  const [contact, setContact] = useState(activeAccount?.email || '');
  const [confirmed, setConfirmed] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submittedCode, setSubmittedCode] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (activeAccount) {
      if (!reporterName) setReporterName(activeAccount.name);
      if (!contact) setContact(activeAccount.email);
    }
  }, [activeAccount?.id]);

  const handlePhotoChange = (file: File | null) => {
    setPhotoFile(file);
    if (file) {
      setPhotoPreview(URL.createObjectURL(file));
    } else {
      setPhotoPreview('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (description.trim().length < 10) {
      setError('Please describe the animal and situation in at least 10 characters.');
      return;
    }
    if (address.trim().length < 3) {
      setError('Enter the street, barangay, or pin the location on the map.');
      return;
    }
    if (!validContact(contact)) {
      setError('Enter a valid phone number or email address.');
      return;
    }
    if (!confirmed) {
      setError('Please confirm the details and privacy permission before sending.');
      return;
    }

    setBusy(true);
    try {
      let acctId = activeAccount?.id || '';
      let acctType: 'google' | 'demo' = activeAccount?.type || 'demo';
      let acctName = activeAccount?.name || reporterName.trim() || 'Community Reporter';
      let acctEmail = activeAccount?.email || '';

      if (!activeAccount) {
        const guestEmail = contact.includes('@')
          ? contact.trim().toLowerCase()
          : `${(reporterName.trim() || 'reporter').toLowerCase().replace(/[^a-z0-9]+/g, '.')}@guest.pawhaven.local`;
        acctId = makeDemoAccountId(guestEmail);
        acctType = 'demo';
        acctEmail = guestEmail;
        await signInWithDemo(acctName, guestEmail);
      }

      const photoData = await resizeImage(photoFile, 720);
      const code = newTrackingCode('RP');
      const fullAddress = (address.trim() + (landmark.trim() ? ` (Landmark: ${landmark.trim()})` : '')).slice(0, 400);

      const batch = writeBatch(db);
      const reportRef = doc(db, 'reports', code);
      const trackRef = doc(db, 'tracking', code);

      batch.set(reportRef, {
        code,
        accountId: acctId,
        accountType: acctType,
        accountName: acctName.slice(0, 80),
        accountEmail: acctEmail.slice(0, 120),
        reporterName: reporterName.trim().slice(0, 80),
        contact: contact.trim().slice(0, 120),
        species: species.slice(0, 30),
        animalCount: Math.min(99, Math.max(1, Math.round(Number(animalCount) || 1))),
        urgency,
        injured,
        stillThere,
        description: description.trim().slice(0, 2000),
        address: fullAddress,
        lat: loc ? loc.lat : null,
        lng: loc ? loc.lng : null,
        photo: photoData || '',
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(trackRef, {
        code,
        kind: 'report',
        label: `${species} · ${urgency}`.slice(0, 80),
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      addTrackedCode(code);
      setSubmittedCode(code);
      setDescription('');
      setAddress('');
      setLandmark('');
      setPhotoFile(null);
      setPhotoPreview('');
      setLoc(null);
      setConfirmed(false);
    } catch (err) {
      setError('Could not send report. Please try again.');
      handleFirestoreError(err, OperationType.WRITE, 'reports');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="report" className="py-24 bg-white border-t border-stone-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid lg:grid-cols-12 gap-10 items-start mb-10">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold tracking-wide text-emerald-700">Community Rescue Intake</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight mt-2">
              Report a Stray Animal in Need
            </h2>
            <p className="text-stone-600 mt-3 leading-relaxed">
              Share the location, condition, and a photo in under two minutes. Our team reviews every report personally and sends live updates straight to your notification bell.
            </p>
          </div>

          <div className="lg:col-span-6 grid sm:grid-cols-3 gap-4 bg-stone-50 border border-stone-200 rounded-xl p-5">
            {SAFETY_TIPS.map(([title, body]) => (
              <div key={title}>
                <h3 className="text-xs font-bold text-stone-900">{title}</h3>
                <p className="text-xs text-stone-600 mt-1 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>

        {submittedCode ? (
          <div className="bg-stone-50 border border-stone-200 rounded-2xl p-8 max-w-2xl">
            <CheckCircle2 className="w-11 h-11 text-emerald-700 mb-3" />
            <h3 className="text-xl font-bold text-stone-900">Report Received</h3>
            <p className="text-sm text-stone-600 mt-2">
              Your case reference has been added to the notification bell in the top bar:
            </p>
            <div className="mt-3 flex items-center gap-3">
              <span className="font-mono text-2xl font-bold text-stone-900 tracking-wider">
                {submittedCode}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(submittedCode);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-stone-200 hover:bg-stone-100 text-stone-800 rounded-md cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? 'Copied' : 'Copy Code'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSubmittedCode('')}
              className="mt-6 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              Send Another Report
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-stone-50 border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-8"
          >
            <div className="grid lg:grid-cols-2 gap-8">
              {/* Column 1: Animal Condition */}
              <div className="space-y-4">
                <h3 className="text-base font-bold text-stone-900 pb-2 border-b border-stone-200">
                  01. Animal Details & Urgency
                </h3>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">Urgency Level *</label>
                  <div className="grid grid-cols-3 gap-2">
                    {URGENCY_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setUrgency(opt)}
                        className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                          urgency === opt
                            ? opt === 'Emergency'
                              ? 'bg-red-600 border-red-600 text-white'
                              : 'bg-stone-900 border-stone-900 text-white'
                            : 'bg-white border-stone-300 text-stone-700 hover:border-stone-400'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Animal Type *</label>
                    <select
                      value={species}
                      onChange={(e) => setSpecies(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      <option>Dog</option>
                      <option>Cat</option>
                      <option>Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">How Many *</label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={animalCount}
                      onChange={(e) => setAnimalCount(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Visibly Injured?</label>
                    <select
                      value={injured}
                      onChange={(e) => setInjured(e.target.value as typeof injured)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      {YN_OPTIONS.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Still at Location?</label>
                    <select
                      value={stillThere}
                      onChange={(e) => setStillThere(e.target.value as typeof stillThere)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      {YN_OPTIONS.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Situation & Appearance *
                  </label>
                  <textarea
                    rows={4}
                    maxLength={2000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe any injuries, markings, collar, or behavior."
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <div className="text-right text-[11px] text-stone-400 tabular-nums mt-1">
                    {description.length}/2000
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Photo (Optional)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoChange(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-stone-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-stone-300 file:text-xs file:font-medium file:bg-white file:text-stone-700 hover:file:bg-stone-100"
                  />
                  {photoPreview && (
                    <img
                      src={photoPreview}
                      alt="Selected report preview"
                      className="mt-3 h-36 w-full object-cover rounded-lg border border-stone-200"
                    />
                  )}
                </div>
              </div>

              {/* Column 2: Location & Contact */}
              <div className="space-y-4">
                <h3 className="text-base font-bold text-stone-900 pb-2 border-b border-stone-200">
                  02. Where Did You See Them?
                </h3>

                <MapPicker
                  onPick={(p) => {
                    setLoc({ lat: p.lat, lng: p.lng });
                    if (p.address) setAddress(p.address);
                  }}
                />

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Street / Barangay / Address *
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. Pureza St, Brgy 628, Sta. Mesa, Manila"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Nearby Landmark or Directions
                  </label>
                  <input
                    type="text"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="e.g. beside the convenience store, under footbridge"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                {loc && (
                  <p className="text-xs text-emerald-700 font-mono">
                    GPS pinned: {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
                  </p>
                )}

                <h3 className="text-base font-bold text-stone-900 pt-2 pb-2 border-b border-stone-200">
                  03. Your Contact & Permission
                </h3>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Your Name</label>
                    <input
                      type="text"
                      value={reporterName}
                      onChange={(e) => setReporterName(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Phone or Email *</label>
                    <input
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="09XX XXX XXXX or email"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-stone-600 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="mt-0.5 rounded border-stone-300 text-emerald-700 focus:ring-emerald-600"
                  />
                  <span>
                    I confirm these details are accurate and allow Pawhaven staff to contact me regarding this rescue. *
                  </span>
                </label>
              </div>
            </div>

            {error && <p className="text-sm text-red-600 font-medium">{error}</p>}

            <div className="pt-4 border-t border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-stone-500">
                Every report is checked personally before dispatch. Watch the notification bell for live status updates.
              </p>
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-3 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {busy ? 'Sending Report...' : 'Send Rescue Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

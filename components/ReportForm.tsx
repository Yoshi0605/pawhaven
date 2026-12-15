'use client';

import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { AlertTriangle, ArrowRight, CheckCircle2, Copy, ShieldAlert } from 'lucide-react';
import { auth, db } from '@/lib/firebase';
import { ReportUrgency } from '@/lib/types';
import { newTrackingCode, resizeImage, validContact } from '@/lib/utils';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { useAccount } from './AccountProvider';
import { triggerTrackLookup } from './NotificationBell';
import MapPicker from './MapPicker';
import PolicyModal from './PolicyModal';

const TRIAGE_OPTIONS = ['Not sure', 'Yes', 'No'] as const;
const URGENCY_CARDS: {
  value: ReportUrgency;
  label: string;
  summary: string;
}[] = [
  {
    value: 'Emergency',
    label: 'Emergency',
    summary: 'Severe injury, bleeding, traffic danger, or collapsed animal',
  },
  {
    value: 'Urgent',
    label: 'Urgent',
    summary: 'Malnourished, limping, stranded, or vulnerable puppy/kitten',
  },
  {
    value: 'Standard',
    label: 'Standard',
    summary: 'Routine stray sighting for scheduled community outreach',
  },
];

export default function ReportForm({ mapsApiKey }: { mapsApiKey?: string }) {
  const { activeAccount, emergencyGuestId, addTrackedCode } = useAccount();

  const [urgency, setUrgency] = useState<ReportUrgency>('Urgent');
  const [species, setSpecies] = useState('Dog');
  const [animalCount, setAnimalCount] = useState('1');
  const [injured, setInjured] = useState<'Yes' | 'No' | 'Not sure'>('Not sure');
  const [aggressiveOrThreat, setAggressiveOrThreat] = useState<'Yes' | 'No' | 'Not sure'>('Not sure');
  const [stillThere, setStillThere] = useState<'Yes' | 'No' | 'Not sure'>('Yes');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');

  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [placeId, setPlaceId] = useState('');
  const [address, setAddress] = useState('');
  const [barangay, setBarangay] = useState('');
  const [landmark, setLandmark] = useState('');

  const [reporterName, setReporterName] = useState('');
  const [contact, setContact] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submittedCode, setSubmittedCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [policyOpen, setPolicyOpen] = useState(false);

  useEffect(() => {
    if (activeAccount) {
      if (!reporterName) setReporterName(activeAccount.name);
      if (!contact) setContact(activeAccount.email);
    }
  }, [activeAccount?.id]);

  useEffect(() => {
    const onPrefill = (e: Event) => {
      const detail = (e as CustomEvent<{ urgency?: ReportUrgency; species?: string; landmark?: string }>).detail;
      if (!detail) return;
      if (detail.urgency) setUrgency(detail.urgency);
      if (detail.species) setSpecies(detail.species);
      if (detail.landmark) setLandmark(detail.landmark);
    };
    window.addEventListener('pawhaven-prefill-report', onPrefill);
    return () => window.removeEventListener('pawhaven-prefill-report', onPrefill);
  }, []);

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
      setError('Please describe the animal condition and surroundings in at least 10 characters.');
      return;
    }
    if (address.trim().length < 3) {
      setError('Please use the GPS map pin or enter the street / barangay location.');
      return;
    }
    if (!validContact(contact)) {
      setError('Please enter a valid mobile number or email address so coordinators can verify.');
      return;
    }
    if (!confirmed) {
      setError('Please confirm report accuracy and contact consent before submitting.');
      return;
    }

    setBusy(true);
    try {
      const signedInUser = auth.currentUser;
      const isVerifiedGoogle = Boolean(signedInUser && signedInUser.emailVerified);

      const accountId = isVerifiedGoogle
        ? signedInUser!.uid
        : emergencyGuestId || `guest_field_${Date.now()}`;
      const accountType: 'google' | 'emergency_guest' = isVerifiedGoogle
        ? 'google'
        : 'emergency_guest';
      const accountName = isVerifiedGoogle
        ? (signedInUser!.displayName || reporterName.trim() || 'Community Member').slice(0, 80)
        : (reporterName.trim() || 'Emergency Field Reporter').slice(0, 80);
      const accountEmail = isVerifiedGoogle
        ? (signedInUser!.email || '').slice(0, 120)
        : contact.includes('@')
          ? contact.trim().slice(0, 120)
          : '';

      const photoData = await resizeImage(photoFile, 720);
      const code = newTrackingCode('RP');
      const fullAddress = (
        address.trim() + (landmark.trim() ? ` (Landmark: ${landmark.trim()})` : '')
      ).slice(0, 400);

      const batch = writeBatch(db);
      const reportRef = doc(db, 'reports', code);
      const trackRef = doc(db, 'tracking', code);

      batch.set(reportRef, {
        code,
        accountId,
        accountType,
        accountName,
        accountEmail,
        reporterName: reporterName.trim().slice(0, 80),
        contact: contact.trim().slice(0, 120),
        species: species.slice(0, 30),
        animalCount: Math.min(99, Math.max(1, Math.round(Number(animalCount) || 1))),
        urgency,
        injured,
        aggressiveOrThreat,
        stillThere,
        description: description.trim().slice(0, 2000),
        address: fullAddress,
        barangay: barangay.trim().slice(0, 120),
        lat: loc ? loc.lat : null,
        lng: loc ? loc.lng : null,
        placeId: placeId.slice(0, 160),
        photo: photoData || '',
        status: 'new',
        assignedStaffEmail: '',
        staffNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(trackRef, {
        code,
        kind: 'report',
        label: `${species} · ${urgency}`.slice(0, 80),
        status: 'new',
        summaryNote: 'Logged for manual staff verification and dispatch.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      addTrackedCode(code);
      setSubmittedCode(code);
      setDescription('');
      setAddress('');
      setBarangay('');
      setLandmark('');
      setPlaceId('');
      setPhotoFile(null);
      setPhotoPreview('');
      setLoc(null);
      setConfirmed(false);
    } catch (err) {
      setError('Could not submit report. Please check your connection and try again.');
      handleFirestoreError(err, OperationType.WRITE, 'reports');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="report" className="py-16 sm:py-24 bg-[#F3F1EB] border-t border-[#E3E1DA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid lg:grid-cols-12 gap-8 items-end mb-10">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3E6F58]">
              Stray Sighting &amp; Emergency Fast-Track
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold text-[#23332C] tracking-tight mt-2">
              Report a Stray Animal in Need
            </h2>
            <p className="text-[#54625B] mt-3 leading-relaxed max-w-2xl">
              Submit GPS coordinates, urgency triage, and optional photos without needing an
              account. Coordinators verify every report manually before field outreach.
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="p-4 rounded-xl bg-[#FBF4EE] border border-[#E7D4C5] text-[#6B4229] flex items-start gap-3 text-xs sm:text-sm">
              <AlertTriangle className="w-4 h-4 text-[#B6724C] shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold block">Immediate Veterinary Care Notice</strong>
                <span>
                  This coordination platform does not replace emergency veterinary trauma care or
                  24/7 municipal impound response. Contact a nearby licensed clinic immediately for
                  life-threatening injuries.
                </span>
              </div>
            </div>
          </div>
        </div>

        {submittedCode ? (
          <div className="animate-fade-up bg-white border border-[#A7C2B1] rounded-2xl p-8 max-w-2xl shadow-xs">
            <CheckCircle2 className="w-11 h-11 text-[#3E6F58] mb-3" />
            <h3 className="text-2xl font-semibold text-[#23332C]">
              Rescue Report Logged for Coordinator Triage
            </h3>
            <p className="text-sm text-[#54625B] mt-2 leading-relaxed">
              Your tracking code has been added to your Notification Bell. Coordinators will review
              the pinned coordinates and update your status in real time.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="font-mono text-2xl font-bold text-[#23332C] tracking-wider tabular-nums">
                {submittedCode}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(submittedCode);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#FAF8F4] border border-[#D4D2CA] hover:bg-[#F3F1EB] text-[#23332C] rounded-md transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? 'Copied' : 'Copy Code'}
              </button>
              <button
                type="button"
                onClick={() => triggerTrackLookup(submittedCode)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#3E6F58] hover:bg-[#315946] text-white rounded-md transition-colors cursor-pointer"
              >
                <span>Track Live Status</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSubmittedCode('')}
              className="mt-6 px-5 py-2.5 bg-[#23332C] hover:bg-[#2F443B] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Submit Another Sighting
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-white border border-[#E3E1DA] rounded-2xl p-5 sm:p-8 space-y-8 shadow-xs"
          >
            {/* Step 1: Fast Urgency Triage */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E3E1DA] mb-4">
                <h3 className="text-base font-semibold text-[#23332C]">
                  01. Emergency Triage &amp; Animal Condition
                </h3>
                <span className="text-xs text-[#64716B]">
                  {activeAccount
                    ? `Signed in as ${activeAccount.name}`
                    : 'Fast Emergency Guest Mode Active'}
                </span>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 mb-6">
                {URGENCY_CARDS.map((card) => {
                  const selected = urgency === card.value;
                  const isEmergency = card.value === 'Emergency';
                  return (
                    <button
                      key={card.value}
                      type="button"
                      onClick={() => setUrgency(card.value)}
                      className={`text-left p-4 rounded-xl border transition-all duration-150 cursor-pointer ${
                        selected
                          ? isEmergency
                            ? 'bg-[#A44343] border-[#A44343] text-white shadow-xs'
                            : 'bg-[#3E6F58] border-[#3E6F58] text-white shadow-xs'
                          : 'bg-[#FAF8F4] border-[#DCDAD2] text-[#23332C] hover:border-[#B6C2BA]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{card.label}</span>
                        {isEmergency && (
                          <ShieldAlert
                            className={`w-4 h-4 ${selected ? 'text-[#F5E0DF]' : 'text-[#A44343]'}`}
                          />
                        )}
                      </div>
                      <p
                        className={`text-xs mt-1 leading-relaxed ${
                          selected ? 'text-white/90' : 'text-[#54625B]'
                        }`}
                      >
                        {card.summary}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="grid lg:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#23332C] mb-1">
                        Species *
                      </label>
                      <select
                        value={species}
                        onChange={(e) => setSpecies(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white text-[#23332C] focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                      >
                        <option value="Dog">Dog (Aspin / Mixed)</option>
                        <option value="Cat">Cat (Puspin / Mixed)</option>
                        <option value="Other">Other Domestic Animal</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#23332C] mb-1">
                        Animal Count *
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={animalCount}
                        onChange={(e) => setAnimalCount(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white text-[#23332C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#23332C] mb-1">
                        Visible Injury?
                      </label>
                      <select
                        value={injured}
                        onChange={(e) => setInjured(e.target.value as typeof injured)}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white text-[#23332C] focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                      >
                        {TRIAGE_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#23332C] mb-1">
                        Aggressive / Threat?
                      </label>
                      <select
                        value={aggressiveOrThreat}
                        onChange={(e) =>
                          setAggressiveOrThreat(e.target.value as typeof aggressiveOrThreat)
                        }
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white text-[#23332C] focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                      >
                        {TRIAGE_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#23332C] mb-1">
                        Still On-Site?
                      </label>
                      <select
                        value={stillThere}
                        onChange={(e) => setStillThere(e.target.value as typeof stillThere)}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white text-[#23332C] focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                      >
                        {TRIAGE_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Situation &amp; Condition Notes *
                    </label>
                    <textarea
                      rows={4}
                      maxLength={2000}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe visible wounds, mobility, coat markings, collar, and immediate hazards (traffic, flooding, crowd)."
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white text-[#23332C] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                    />
                    <div className="text-right text-[11px] text-stone-500 tabular-nums mt-1">
                      {description.length}/2000
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Site Photo (Optional, Safe Distance Only)
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handlePhotoChange(e.target.files?.[0] || null)}
                      className="block w-full text-xs text-stone-700 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-stone-300 file:text-xs file:font-semibold file:bg-[#FAF8F4] file:text-[#23332C] hover:file:bg-stone-100 file:transition-colors"
                    />
                    {photoPreview && (
                      <img
                        src={photoPreview}
                        alt="Uploaded animal sighting preview"
                        className="mt-3 h-40 w-full object-cover rounded-lg border border-stone-200 animate-fade-up"
                      />
                    )}
                  </div>
                </div>

                {/* Column 2: Google Maps & Auto-Fill Location */}
                <div className="space-y-4">
                  <MapPicker
                    apiKey={mapsApiKey}
                    onPick={(p) => {
                      setLoc({ lat: p.lat, lng: p.lng });
                      if (p.address) setAddress(p.address);
                      if (p.barangay) setBarangay(p.barangay);
                      if (p.placeId) setPlaceId(p.placeId);
                    }}
                  />

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#23332C] mb-1">
                        Street / Full Address *
                      </label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Auto-filled via GPS or enter street"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white text-[#23332C] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#23332C] mb-1">
                        Barangay / District
                      </label>
                      <input
                        type="text"
                        value={barangay}
                        onChange={(e) => setBarangay(e.target.value)}
                        placeholder="e.g. Barangay or district"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white text-[#23332C] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Specific Landmark / Access Notes
                    </label>
                    <input
                      type="text"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="e.g. Near footbridge or corner store"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white text-[#23332C] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                    />
                  </div>

                  <div className="pt-2 border-t border-stone-200 grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#23332C] mb-1">
                        Reporter Name
                      </label>
                      <input
                        type="text"
                        value={reporterName}
                        onChange={(e) => setReporterName(e.target.value)}
                        placeholder="Optional"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white text-[#23332C] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#23332C] mb-1">
                        Mobile or Email *
                      </label>
                      <input
                        type="text"
                        value={contact}
                        onChange={(e) => setContact(e.target.value)}
                        placeholder="09XX XXX XXXX or email"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white text-[#23332C] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                      />
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 text-xs text-stone-700 pt-1">
                    <input
                      id="report-privacy-consent"
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      className="mt-0.5 rounded border-stone-400 text-[#3E6F58] focus:ring-[#3E6F58] cursor-pointer"
                    />
                    <div className="leading-relaxed">
                      <label htmlFor="report-privacy-consent" className="cursor-pointer">
                        I confirm this sighting is accurate and consent to coordination contact under
                        our{' '}
                      </label>
                      <button
                        type="button"
                        onClick={() => setPolicyOpen(true)}
                        className="underline font-semibold text-[#3E6F58] hover:text-[#23332C] cursor-pointer"
                      >
                        RA 10173 Data Privacy Policy
                      </button>
                      <label htmlFor="report-privacy-consent" className="cursor-pointer">
                        . *
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {error && <p className="text-sm text-[#923B3B] font-semibold">{error}</p>}

            <div className="pt-4 border-t border-[#E3E1DA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-[#54625B]">
                No automatic dispatch: coordinators manually verify safety, location, and urgency
                before assigning a field volunteer.
              </p>
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-3.5 bg-[#3E6F58] hover:bg-[#315946] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {busy ? 'Submitting Report...' : 'Submit Rescue Report'}
              </button>
            </div>
          </form>
        )}
      </div>

      <PolicyModal policyKey={policyOpen ? 'privacy' : null} onClose={() => setPolicyOpen(false)} />
    </section>
  );
}

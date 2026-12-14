'use client';

import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { ArrowRight, CheckCircle2, Search, ShieldCheck, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { AnimalRecord, STARTER_ANIMALS } from '@/lib/types';
import { makeDemoAccountId, newTrackingCode, validContact } from '@/lib/utils';
import { useAccount } from './AccountProvider';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';

interface ApplyFormState {
  name: string;
  contact: string;
  age: string;
  city: string;
  occupation: string;
  housing: 'House' | 'Apartment' | 'Condo' | 'Other';
  ownsOrRents: 'Own' | 'Rent';
  householdSize: string;
  hasYard: 'Yes' | 'No';
  otherPets: string;
  experience: string;
  hoursAlone: string;
  visitTime: 'Anytime' | 'Weekdays' | 'Weekends';
  reason: string;
  agreedHomeVisit: boolean;
  agreedLifetimeCare: boolean;
  agreedPrivacy: boolean;
}

const EMPTY_FORM: ApplyFormState = {
  name: '',
  contact: '',
  age: '',
  city: '',
  occupation: '',
  housing: 'House',
  ownsOrRents: 'Own',
  householdSize: '2',
  hasYard: 'Yes',
  otherPets: '',
  experience: 'First-time owner',
  hoursAlone: 'Less than 4 hours',
  visitTime: 'Anytime',
  reason: '',
  agreedHomeVisit: false,
  agreedLifetimeCare: false,
  agreedPrivacy: false,
};

const STEPS = ['About You', 'Home Setup', 'Commitment', 'Review'];

function AdoptionModal({
  animal,
  onClose,
}: {
  animal: AnimalRecord;
  onClose: () => void;
}) {
  const { activeAccount, addTrackedCode, signInWithDemo } = useAccount();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<ApplyFormState>(() => ({
    ...EMPTY_FORM,
    name: activeAccount?.name || '',
    contact: activeAccount?.email || '',
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submittedCode, setSubmittedCode] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const update = <K extends keyof ApplyFormState>(key: K, val: ApplyFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleNext = () => {
    setError('');
    if (step === 0) {
      if (!form.name.trim() || !form.contact.trim() || !form.age || !form.city.trim()) {
        setError('Please complete all required fields marked with *.');
        return;
      }
      if (!validContact(form.contact)) {
        setError('Enter a valid phone number or email address.');
        return;
      }
      if (Number(form.age) < 18) {
        setError('Adopters must be at least 18 years old.');
        return;
      }
    }
    if (step === 1 && (!form.householdSize || Number(form.householdSize) < 1)) {
      setError('Enter the number of people in your household.');
      return;
    }
    if (step === 2) {
      if (form.reason.trim().length < 10) {
        setError('Please share a few words (at least 10 characters) about why you would like to adopt.');
        return;
      }
      if (!form.agreedHomeVisit || !form.agreedLifetimeCare || !form.agreedPrivacy) {
        setError('Please confirm all three adoption and privacy agreements.');
        return;
      }
    }
    setStep((s) => s + 1);
  };

  const handleSubmit = async () => {
    setError('');
    setBusy(true);
    try {
      let acctId = activeAccount?.id || '';
      let acctType: 'google' | 'demo' = activeAccount?.type || 'demo';
      let acctEmail = activeAccount?.email || '';

      if (!activeAccount) {
        const guestEmail = form.contact.includes('@')
          ? form.contact.trim().toLowerCase()
          : `${form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '.') || 'guest'}@guest.pawhaven.local`;
        acctId = makeDemoAccountId(guestEmail);
        acctType = 'demo';
        acctEmail = guestEmail;
        await signInWithDemo(form.name.trim(), guestEmail);
      }

      const code = newTrackingCode('AD');
      const batch = writeBatch(db);
      const reqRef = doc(db, 'adoption_requests', code);
      const trackRef = doc(db, 'tracking', code);

      batch.set(reqRef, {
        code,
        animalId: animal.id,
        animalName: animal.name.slice(0, 80),
        accountId: acctId,
        accountType: acctType,
        accountEmail: acctEmail.slice(0, 120),
        applicantName: form.name.trim().slice(0, 80),
        contact: form.contact.trim().slice(0, 120),
        age: Math.min(120, Math.max(18, Math.round(Number(form.age)))),
        city: form.city.trim().slice(0, 120),
        occupation: form.occupation.trim().slice(0, 80),
        housing: form.housing,
        ownsOrRents: form.ownsOrRents,
        householdSize: Math.min(50, Math.max(1, Math.round(Number(form.householdSize)))),
        hasYard: form.hasYard,
        otherPets: form.otherPets.trim().slice(0, 200),
        experience: form.experience.slice(0, 60),
        hoursAlone: form.hoursAlone.slice(0, 60),
        visitTime: form.visitTime,
        reason: form.reason.trim().slice(0, 2000),
        agreedHomeVisit: true,
        agreedLifetimeCare: true,
        agreedPrivacy: true,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(trackRef, {
        code,
        kind: 'adoption',
        label: `Adopt ${animal.name}`.slice(0, 80),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      addTrackedCode(code);
      setSubmittedCode(code);
    } catch (err) {
      setError('Could not submit application. Please check your details and try again.');
      handleFirestoreError(err, OperationType.WRITE, 'adoption_requests');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Apply to adopt ${animal.name}`}
        className="animate-sheet-in w-full max-w-xl bg-white border border-stone-200 rounded-2xl shadow-2xl p-6 sm:p-8 relative my-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close application"
          className="absolute top-4 right-4 p-2 text-stone-400 hover:text-stone-700 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-4 pb-5 border-b border-stone-200">
          <div className="w-16 h-16 rounded-xl bg-stone-100 overflow-hidden shrink-0 flex items-center justify-center text-lg font-bold text-emerald-700">
            {animal.photo ? (
              <img
                src={animal.photo}
                alt={animal.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              animal.name[0]
            )}
          </div>
          <div>
            <h3 className="text-xl font-bold text-stone-900">Adopt {animal.name}</h3>
            <p className="text-xs text-stone-500 mt-0.5">
              {animal.species} · {animal.age} · {animal.sex}
            </p>
            {animal.medicalNotes && (
              <p className="text-[11px] text-emerald-800 mt-1">{animal.medicalNotes}</p>
            )}
          </div>
        </div>

        {submittedCode ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto mb-3" />
            <h4 className="text-lg font-bold text-stone-900">Application Received</h4>
            <p className="text-sm text-stone-600 mt-2">
              Reference <span className="font-mono font-semibold text-stone-900">{submittedCode}</span> has been added to
              your notification bell. You will receive an alert as soon as our team reviews your application.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="mt-5">
            <div className="grid grid-cols-4 gap-2 mb-5">
              {STEPS.map((label, idx) => (
                <div key={label} className="space-y-1">
                  <div className={`h-1.5 rounded-full transition-colors ${idx <= step ? 'bg-emerald-700' : 'bg-stone-200'}`} />
                  <div className={`text-[11px] font-medium ${idx === step ? 'text-emerald-800' : 'text-stone-400'}`}>
                    {label}
                  </div>
                </div>
              ))}
            </div>

            {step === 0 && (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Full Name *</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => update('name', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Age (18+) *</label>
                    <input
                      type="number"
                      min={18}
                      value={form.age}
                      onChange={(e) => update('age', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Phone or Email *</label>
                    <input
                      type="text"
                      value={form.contact}
                      onChange={(e) => update('contact', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">City or Barangay *</label>
                    <input
                      type="text"
                      value={form.city}
                      onChange={(e) => update('city', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Occupation</label>
                  <input
                    type="text"
                    value={form.occupation}
                    onChange={(e) => update('occupation', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Home Type</label>
                    <select
                      value={form.housing}
                      onChange={(e) => update('housing', e.target.value as ApplyFormState['housing'])}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      <option>House</option>
                      <option>Apartment</option>
                      <option>Condo</option>
                      <option>Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Own or Rent</label>
                    <select
                      value={form.ownsOrRents}
                      onChange={(e) => update('ownsOrRents', e.target.value as 'Own' | 'Rent')}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      <option>Own</option>
                      <option>Rent</option>
                    </select>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">People in Household *</label>
                    <input
                      type="number"
                      min={1}
                      value={form.householdSize}
                      onChange={(e) => update('householdSize', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Fenced Yard or Safe Space</label>
                    <select
                      value={form.hasYard}
                      onChange={(e) => update('hasYard', e.target.value as 'Yes' | 'No')}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      <option>Yes</option>
                      <option>No</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Other Pets at Home</label>
                  <input
                    type="text"
                    value={form.otherPets}
                    onChange={(e) => update('otherPets', e.target.value)}
                    placeholder="e.g. 1 vaccinated dog, or none"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Pet Care Experience</label>
                    <select
                      value={form.experience}
                      onChange={(e) => update('experience', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      <option>First-time owner</option>
                      <option>Some experience</option>
                      <option>Experienced owner</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Daily Hours Alone</label>
                    <select
                      value={form.hoursAlone}
                      onChange={(e) => update('hoursAlone', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      <option>Less than 4 hours</option>
                      <option>4 to 8 hours</option>
                      <option>More than 8 hours</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Why would you like to adopt {animal.name}? *
                  </label>
                  <textarea
                    rows={4}
                    value={form.reason}
                    onChange={(e) => update('reason', e.target.value)}
                    placeholder="Share a bit about your daily routine and readiness to care for a pet."
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Preferred Time for Screening Call or Home Check
                  </label>
                  <select
                    value={form.visitTime}
                    onChange={(e) => update('visitTime', e.target.value as ApplyFormState['visitTime'])}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option>Anytime</option>
                    <option>Weekdays</option>
                    <option>Weekends</option>
                  </select>
                </div>
                <div className="space-y-2.5 pt-2">
                  <label className="flex items-start gap-2.5 text-xs text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.agreedHomeVisit}
                      onChange={(e) => update('agreedHomeVisit', e.target.checked)}
                      className="mt-0.5 rounded border-stone-300 text-emerald-700 focus:ring-emerald-600"
                    />
                    <span>I agree to a screening conversation and home check with Pawhaven staff. *</span>
                  </label>
                  <label className="flex items-start gap-2.5 text-xs text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.agreedLifetimeCare}
                      onChange={(e) => update('agreedLifetimeCare', e.target.checked)}
                      className="mt-0.5 rounded border-stone-300 text-emerald-700 focus:ring-emerald-600"
                    />
                    <span>I commit to lifelong food, shelter, anti-rabies shots, and veterinary care. *</span>
                  </label>
                  <label className="flex items-start gap-2.5 text-xs text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.agreedPrivacy}
                      onChange={(e) => update('agreedPrivacy', e.target.checked)}
                      className="mt-0.5 rounded border-stone-300 text-emerald-700 focus:ring-emerald-600"
                    />
                    <span>I agree that Pawhaven may review my application details solely for adoption screening. *</span>
                  </label>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="bg-stone-50 border border-stone-200 rounded-lg p-4 text-sm space-y-2">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-stone-500">Applicant:</span>{' '}
                    <span className="font-medium text-stone-900">{form.name}</span>
                  </div>
                  <div>
                    <span className="text-stone-500">Contact:</span>{' '}
                    <span className="font-medium text-stone-900">{form.contact}</span>
                  </div>
                  <div>
                    <span className="text-stone-500">Location:</span>{' '}
                    <span className="font-medium text-stone-900">{form.city}</span>
                  </div>
                  <div>
                    <span className="text-stone-500">Housing:</span>{' '}
                    <span className="font-medium text-stone-900">
                      {form.housing} ({form.ownsOrRents})
                    </span>
                  </div>
                  <div>
                    <span className="text-stone-500">Household:</span>{' '}
                    <span className="font-medium text-stone-900">{form.householdSize} people</span>
                  </div>
                  <div>
                    <span className="text-stone-500">Screening Window:</span>{' '}
                    <span className="font-medium text-stone-900">{form.visitTime}</span>
                  </div>
                </div>
                <div className="pt-2 border-t border-stone-200 text-xs text-stone-700">
                  <span className="font-semibold text-stone-900">Reason:</span> {form.reason}
                </div>
              </div>
            )}

            {error && <p className="text-xs text-red-600 font-medium mt-3">{error}</p>}

            <div className="mt-6 flex items-center justify-between gap-4">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setStep((s) => s - 1);
                  }}
                  className="px-4 py-2 text-sm font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors cursor-pointer"
                >
                  Back
                </button>
              ) : (
                <span />
              )}

              {step < 3 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-5 py-2.5 text-sm font-medium bg-stone-900 hover:bg-stone-800 text-white rounded-lg transition-colors cursor-pointer"
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSubmit}
                  className="px-5 py-2.5 text-sm font-medium bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'Submitting...' : 'Submit Application'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdoptCatalog() {
  const [animals, setAnimals] = useState<AnimalRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [speciesFilter, setSpeciesFilter] = useState('all');
  const [sexFilter, setSexFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AnimalRecord | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'animals'), orderBy('createdAt', 'desc'), limit(60));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AnimalRecord, 'id'>) }))
          .filter((a) => a.status === 'available');
        setAnimals(docs);
        setLoaded(true);
      },
      (err) => {
        setLoaded(true);
        handleFirestoreError(err, OperationType.LIST, 'animals');
      },
    );
    return () => unsub();
  }, []);

  const speciesOptions = ['all', ...Array.from(new Set(animals.map((a) => a.species)))];

  const filtered = animals.filter((a) => {
    const matchesSpecies = speciesFilter === 'all' || a.species === speciesFilter;
    const matchesSex = sexFilter === 'all' || a.sex === sexFilter;
    const matchesSearch =
      !search.trim() ||
      a.name.toLowerCase().includes(search.trim().toLowerCase()) ||
      a.description.toLowerCase().includes(search.trim().toLowerCase());
    return matchesSpecies && matchesSex && matchesSearch;
  });

  return (
    <section id="adopt" className="py-24 bg-stone-50 border-t border-stone-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-emerald-700">Permanent Adoption</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight mt-2">
              Meet Pets Ready for a Forever Home
            </h2>
            <p className="text-stone-600 mt-3 leading-relaxed">
              Every profile includes verified vaccination, anti-rabies, and spay or neuter details so you can welcome a companion with complete confidence.
            </p>
          </div>
          <div className="text-sm font-medium text-stone-600 tabular-nums whitespace-nowrap">
            {loaded ? `${filtered.length} ready right now` : 'Loading pets...'}
          </div>
        </div>

        {/* Filter bar */}
        <div className="mt-8 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white p-3 rounded-xl border border-stone-200">
          <div className="flex items-center gap-1 flex-wrap">
            {speciesOptions.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeciesFilter(sp)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  speciesFilter === sp
                    ? 'bg-stone-900 text-white'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                }`}
              >
                {sp === 'all' ? 'All Pets' : sp}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name"
                aria-label="Search adoptable pets"
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
              />
            </div>
            <select
              value={sexFilter}
              onChange={(e) => setSexFilter(e.target.value)}
              aria-label="Filter by gender"
              className="px-3 py-1.5 text-sm bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="all">Any Sex</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </div>
        </div>

        {/* Grid */}
        {!loaded ? (
          <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="border border-stone-200 rounded-2xl overflow-hidden bg-white animate-pulse">
                <div className="aspect-4/3 bg-stone-200" />
                <div className="p-6 space-y-3">
                  <div className="h-4 bg-stone-200 rounded w-1/3" />
                  <div className="h-5 bg-stone-200 rounded w-1/2" />
                  <div className="h-12 bg-stone-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-8 bg-white border border-stone-200 rounded-2xl p-8 sm:p-10 text-center">
            <h3 className="text-lg font-bold text-stone-900">
              {animals.length === 0 ? 'No rescue profiles published yet' : 'No pets match your filters'}
            </h3>
            <p className="text-sm text-stone-600 mt-2 max-w-md mx-auto">
              {animals.length === 0
                ? 'Once our staff publish cleared pets in the admin console, they appear here right away. Sample rescue profiles are shown below.'
                : 'Try clearing your search or selecting All Pets.'}
            </p>
            {animals.length === 0 && (
              <div className="mt-8 grid sm:grid-cols-3 gap-5 text-left max-w-4xl mx-auto">
                {STARTER_ANIMALS.map((sample) => (
                  <div key={sample.name} className="bg-stone-50 border border-stone-200 rounded-xl overflow-hidden">
                    <div className="aspect-4/3 bg-stone-200">
                      <img
                        src={sample.photo}
                        alt={sample.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4">
                      <div className="text-xs text-stone-500">
                        {sample.species} · {sample.age} · {sample.sex}
                      </div>
                      <div className="text-base font-bold text-stone-900 mt-0.5">{sample.name}</div>
                      <p className="text-xs text-stone-600 mt-1.5 line-clamp-2">{sample.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((animal) => (
              <article
                key={animal.id}
                className="group animate-fade-up bg-white border border-stone-200 rounded-2xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="aspect-4/3 bg-stone-100 overflow-hidden">
                  {animal.photo ? (
                    <img
                      src={animal.photo}
                      alt={`${animal.name}, ${animal.species}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-stone-100 to-emerald-50 text-stone-500 text-sm font-medium">
                      {animal.name}
                    </div>
                  )}
                </div>

                <div className="p-6 flex-1 flex flex-col">
                  <div className="text-xs font-medium text-stone-500">
                    {animal.species} <span aria-hidden="true">·</span> {animal.age}{' '}
                    <span aria-hidden="true">·</span> {animal.sex}
                  </div>
                  <h3 className="text-xl font-bold text-stone-900 mt-1">{animal.name}</h3>
                  <p className="text-sm text-stone-600 mt-2 leading-relaxed flex-1">{animal.description}</p>

                  <div className="mt-4 pt-4 border-t border-stone-100 text-xs text-stone-700 flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>
                      {[
                        animal.vaccinated ? 'Vaccinated' : 'Needs Vaccine',
                        animal.rabiesVaccinated ? 'Anti-Rabies' : null,
                        animal.spayedNeutered ? 'Spayed/Neutered' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>

                  {animal.medicalNotes && (
                    <p className="text-xs text-stone-500 mt-1.5 line-clamp-2">{animal.medicalNotes}</p>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelected(animal)}
                    className="mt-5 w-full py-2.5 px-4 bg-stone-900 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Apply to Adopt</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {selected && <AdoptionModal animal={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}

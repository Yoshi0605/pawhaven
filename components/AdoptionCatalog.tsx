'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  HeartHandshake,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import { auth, db } from '@/lib/firebase';
import { AnimalRecord, CareStage } from '@/lib/types';
import { CARE_STAGE_META, newTrackingCode, validContact } from '@/lib/utils';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { useAccount } from './AccountProvider';
import { triggerTrackLookup } from './NotificationBell';
import PolicyModal, { PolicyKey } from './PolicyModal';

type CatalogFilter = 'all' | 'available' | 'rehab' | 'sanctuary';

export default function AdoptionCatalog() {
  const { activeAccount, opsRole, addTrackedCode, setAccountModalOpen } = useAccount();

  const [animals, setAnimals] = useState<AnimalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<CatalogFilter>('all');

  const [selectedAnimal, setSelectedAnimal] = useState<AnimalRecord | null>(null);
  const [applicantName, setApplicantName] = useState('');
  const [contact, setContact] = useState('');
  const [age, setAge] = useState('24');
  const [city, setCity] = useState('');
  const [occupation, setOccupation] = useState('');
  const [housing, setHousing] = useState<'House' | 'Apartment' | 'Condo' | 'Other'>('House');
  const [ownsOrRents, setOwnsOrRents] = useState<'Own' | 'Rent'>('Own');
  const [householdSize, setHouseholdSize] = useState('2');
  const [hasYard, setHasYard] = useState<'Yes' | 'No'>('Yes');
  const [otherPets, setOtherPets] = useState('');
  const [experience, setExperience] = useState('Owned dogs/cats before');
  const [hoursAlone, setHoursAlone] = useState('2–4 hours');
  const [visitTime, setVisitTime] = useState<'Anytime' | 'Weekdays' | 'Weekends'>('Weekends');
  const [reason, setReason] = useState('');
  const [agreedHomeVisit, setAgreedHomeVisit] = useState(false);
  const [agreedLifetimeCare, setAgreedLifetimeCare] = useState(false);
  const [agreedRabiesCompliance, setAgreedRabiesCompliance] = useState(false);
  const [agreedPrivacy, setAgreedPrivacy] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submittedCode, setSubmittedCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'animals'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setAnimals(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AnimalRecord, 'id'>),
          })),
        );
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'animals');
      },
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (activeAccount) {
      if (!applicantName) setApplicantName(activeAccount.name);
      if (!contact) setContact(activeAccount.email);
    }
  }, [activeAccount?.id]);

  useEffect(() => {
    if (!selectedAnimal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !activePolicy) setSelectedAnimal(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selectedAnimal, activePolicy]);

  const filteredAnimals = animals.filter((a) => {
    if (filter === 'available') return a.careStage === 'available';
    if (filter === 'rehab') return a.careStage === 'intake' || a.careStage === 'rehabilitation';
    if (filter === 'sanctuary') return a.careStage === 'sanctuary';
    return true;
  });

  const openAdoptionModal = (animal: AnimalRecord) => {
    setError('');
    setSubmittedCode('');
    setSelectedAnimal(animal);
  };

  const handleSubmitAdoption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAnimal) return;
    setError('');

    const signedInUser = auth.currentUser;
    if (!signedInUser || !signedInUser.emailVerified) {
      setError('Permanent adoption requires a verified Google Sign-In.');
      return;
    }

    const parsedAge = Math.round(Number(age) || 0);
    const parsedHousehold = Math.round(Number(householdSize) || 0);

    if (applicantName.trim().length < 2) {
      setError('Enter your full legal name.');
      return;
    }
    if (!validContact(contact)) {
      setError('Enter a valid mobile number or email address.');
      return;
    }
    if (parsedAge < 18 || parsedAge > 120) {
      setError('Applicants for permanent adoption must be at least 18 years old.');
      return;
    }
    if (city.trim().length < 2) {
      setError('Enter your city and barangay.');
      return;
    }
    if (parsedHousehold < 1) {
      setError('Household size must be at least 1.');
      return;
    }
    if (reason.trim().length < 15) {
      setError('Please describe your long-term care plan in at least 15 characters.');
      return;
    }
    if (!agreedHomeVisit || !agreedLifetimeCare || !agreedRabiesCompliance || !agreedPrivacy) {
      setError('All four welfare, rabies compliance, and privacy acknowledgments are required.');
      return;
    }

    setBusy(true);
    try {
      const code = newTrackingCode('AD');
      const batch = writeBatch(db);
      const reqRef = doc(db, 'adoption_requests', code);
      const trackRef = doc(db, 'tracking', code);

      batch.set(reqRef, {
        code,
        animalId: selectedAnimal.id,
        animalName: selectedAnimal.name.slice(0, 80),
        accountId: signedInUser.uid,
        accountEmail: (signedInUser.email || contact.trim()).slice(0, 120),
        applicantName: applicantName.trim().slice(0, 80),
        contact: contact.trim().slice(0, 120),
        age: parsedAge,
        city: city.trim().slice(0, 120),
        occupation: occupation.trim().slice(0, 80),
        housing,
        ownsOrRents,
        householdSize: Math.min(50, Math.max(1, parsedHousehold)),
        hasYard,
        otherPets: otherPets.trim().slice(0, 200),
        experience: experience.slice(0, 60),
        hoursAlone: hoursAlone.slice(0, 60),
        visitTime,
        reason: reason.trim().slice(0, 2000),
        agreedHomeVisit: true,
        agreedLifetimeCare: true,
        agreedRabiesCompliance: true,
        agreedPrivacy: true,
        status: 'pending',
        reviewNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(trackRef, {
        code,
        kind: 'adoption',
        label: `Permanent Adoption · ${selectedAnimal.name}`.slice(0, 80),
        status: 'pending',
        summaryNote: 'Application queued for manual coordinator screening.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      addTrackedCode(code);
      setSubmittedCode(code);
      setReason('');
      setAgreedHomeVisit(false);
      setAgreedLifetimeCare(false);
      setAgreedRabiesCompliance(false);
      setAgreedPrivacy(false);
    } catch (err) {
      setError('Unable to submit adoption application. Please verify your details and try again.');
      handleFirestoreError(err, OperationType.WRITE, 'adoption_requests');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="animals" className="py-16 sm:py-24 bg-[#FAF8F4] border-t border-[#E3E1DA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3E6F58]">
              Care &amp; Sanctuary
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold text-[#23332C] tracking-tight mt-2">
              Meet Animals in Care
            </h2>
            <p className="text-[#54625B] mt-2.5 leading-relaxed">
              Rescued dogs and cats receive veterinary care toward permanent adoption or lifelong
              sanctuary residency.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter animals by care stage"
            className="inline-flex flex-wrap gap-1.5 bg-white border border-[#E3E1DA] p-1 rounded-xl"
          >
            {(
              [
                ['all', 'All Residents'],
                ['available', 'Seeking Permanent Home'],
                ['rehab', 'Recovering in Care'],
                ['sanctuary', 'Lifelong Sanctuary'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                onClick={() => setFilter(key)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  filter === key
                    ? 'bg-[#3E6F58] text-white'
                    : 'text-[#54625B] hover:bg-[#EEF3EE]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-96 rounded-2xl border border-[#E3E1DA] bg-white animate-pulse"
              />
            ))}
          </div>
        ) : filteredAnimals.length === 0 ? (
          <div className="bg-white border border-[#E3E1DA] rounded-2xl p-8 sm:p-10 text-center max-w-2xl mx-auto">
            <Stethoscope className="w-8 h-8 text-[#3E6F58] mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-[#23332C]">
              {animals.length === 0
                ? 'Care Registry Is Ready for Intake'
                : 'No residents match this care stage'}
            </h3>
            <p className="text-sm text-[#54625B] mt-2 leading-relaxed">
              {animals.length === 0
                ? 'Authorized coordinators and veterinarians can add intake profiles or initialize starter sanctuary records from the Operations Portal.'
                : 'Switch tabs above to view animals currently recovering in care or living in permanent sanctuary.'}
            </p>
            {opsRole && (
              <Link
                href="/admin"
                className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 bg-[#3E6F58] hover:bg-[#315946] text-white text-xs font-semibold rounded-lg transition-colors"
              >
                <span>Open Care Registry in Ops Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAnimals.map((animal) => {
              const stageMeta =
                CARE_STAGE_META[animal.careStage as CareStage] || CARE_STAGE_META.intake;
              const canApply = animal.careStage === 'available';

              return (
                <article
                  key={animal.id}
                  className="bg-white border border-stone-200 rounded-2xl overflow-hidden flex flex-col shadow-xs transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="aspect-4/3 bg-stone-100 relative overflow-hidden">
                    {animal.photo ? (
                      <img
                        src={animal.photo}
                        alt={`${animal.name} (${animal.species})`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs font-medium text-stone-500">
                        No shelter photo uploaded yet
                      </div>
                    )}
                  </div>

                  <div className="p-5 sm:p-6 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 text-xs border-b border-stone-100 pb-3">
                      <span className={`px-2 py-0.5 border rounded font-medium ${stageMeta.tone}`}>
                        {stageMeta.label}
                      </span>
                      {animal.rescueCode && (
                        <span className="font-mono text-stone-500 tabular-nums">
                          {animal.rescueCode}
                        </span>
                      )}
                    </div>

                    <div className="mt-3">
                      <h3 className="text-xl font-semibold text-[#23332C]">{animal.name}</h3>
                      <div className="text-xs font-medium text-stone-600 mt-0.5">
                        {animal.species}
                        {animal.breedOrType ? ` · ${animal.breedOrType}` : ''} · {animal.age} ·{' '}
                        {animal.sex}
                      </div>
                    </div>

                    <p className="text-sm text-stone-700 mt-3 leading-relaxed flex-1">
                      {animal.description || 'In structured shelter observation and care.'}
                    </p>

                    {/* Veterinary & RA 9482 Compliance Grid */}
                    <dl className="mt-4 pt-3 border-t border-stone-100 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                      <div className="flex justify-between gap-2">
                        <dt className="text-stone-500">Core Vaccine</dt>
                        <dd className="font-semibold text-[#23332C]">
                          {animal.vaccinated ? 'Updated' : 'Pending'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-stone-500">Anti-Rabies</dt>
                        <dd className="font-semibold text-[#23332C]">
                          {animal.rabiesVaccinated ? 'Vaccinated' : 'Pending'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-stone-500">Spay/Neuter</dt>
                        <dd className="font-semibold text-[#23332C]">
                          {animal.spayedNeutered ? 'Yes' : 'Scheduled'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-stone-500">Quarantine</dt>
                        <dd className="font-semibold text-[#23332C] capitalize">
                          {animal.quarantineStatus}
                        </dd>
                      </div>
                    </dl>

                    {animal.medicalNotes && (
                      <p className="mt-3 text-xs text-stone-600 bg-[#FAF8F4] border border-stone-200 rounded-lg p-2.5 leading-relaxed">
                        <strong className="text-[#23332C]">Vet Note:</strong> {animal.medicalNotes}
                      </p>
                    )}

                    <div className="mt-5">
                      {canApply ? (
                        <button
                          type="button"
                          onClick={() => openAdoptionModal(animal)}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#3E6F58] hover:bg-[#315946] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          <HeartHandshake className="w-4 h-4" />
                          Apply for Permanent Adoption
                        </button>
                      ) : (
                        <div className="w-full px-4 py-2.5 bg-stone-100 text-stone-600 text-xs font-medium rounded-lg text-center">
                          {animal.careStage === 'sanctuary'
                            ? 'Protected in Lifelong Sanctuary Care'
                            : animal.careStage === 'adopted'
                              ? 'Permanently Rehomed'
                              : animal.careStage === 'pending_adoption'
                                ? 'Adoption Screening Underway'
                                : 'Completing Veterinary Rehabilitation'}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Permanent Adoption Screening Modal (Verified Google Sign-In + 4 Legal Checks) */}
      {selectedAnimal && (
        <div
          className="fixed inset-0 z-50 bg-[#23332C]/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedAnimal(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Permanent adoption application for ${selectedAnimal.name}`}
            className="animate-sheet-in w-full max-w-2xl bg-white border border-stone-200 rounded-2xl shadow-2xl p-6 sm:p-8 relative my-8 max-h-[90vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setSelectedAnimal(null)}
              aria-label="Close application modal"
              className="absolute top-4 right-4 p-2 text-stone-500 hover:text-[#23332C] rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-xs font-semibold uppercase tracking-wider text-[#3E6F58]">
              Permanent Adoption Screening
            </div>
            <h3 className="text-2xl font-semibold text-[#23332C] mt-1">
              Adopt {selectedAnimal.name} ({selectedAnimal.species})
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 mt-1.5 leading-relaxed">
              Applications are manually reviewed by coordinators and leadership. Temporary fostering
              is not offered.
            </p>

            {submittedCode ? (
              <div className="mt-6 p-6 rounded-xl bg-[#FAF8F4] border border-emerald-700 space-y-4">
                <CheckCircle2 className="w-10 h-10 text-[#3E6F58]" />
                <div>
                  <h4 className="text-lg font-semibold text-[#23332C]">
                    Adoption Application Logged
                  </h4>
                  <p className="text-sm text-stone-600 mt-1">
                    Track interview and screening progress in your Notification Bell or Case
                    Tracker:
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-xl font-bold text-[#23332C] tabular-nums">
                    {submittedCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(submittedCode);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-stone-300 bg-white rounded-md cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const code = submittedCode;
                      setSelectedAnimal(null);
                      triggerTrackLookup(code);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#3E6F58] text-white rounded-md cursor-pointer"
                  >
                    Track Live Status
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : activeAccount?.type !== 'google' ? (
              <div className="mt-6 p-6 rounded-xl bg-[#FAF8F4] border border-stone-200 space-y-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#3E6F58] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-base font-semibold text-[#23332C]">
                      Verified Google Sign-In Required
                    </h4>
                    <p className="text-sm text-stone-600 mt-1 leading-relaxed">
                      To prevent fraudulent applications and preserve RA 9482 / RA 8485 custody
                      records across devices, permanent adoption screening requires a verified Google
                      account.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(true)}
                  className="px-5 py-2.5 bg-[#3E6F58] hover:bg-[#315946] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Sign In with Google
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitAdoption} noValidate className="mt-6 space-y-4">
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Full Legal Name *
                    </label>
                    <input
                      type="text"
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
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
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Age (18+) *
                    </label>
                    <input
                      type="number"
                      min={18}
                      max={120}
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      City / Barangay *
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. City and barangay"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Occupation
                    </label>
                    <input
                      type="text"
                      value={occupation}
                      onChange={(e) => setOccupation(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Housing
                    </label>
                    <select
                      value={housing}
                      onChange={(e) => setHousing(e.target.value as typeof housing)}
                      className="w-full px-2.5 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                    >
                      <option value="House">House</option>
                      <option value="Apartment">Apartment</option>
                      <option value="Condo">Condo</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Tenure
                    </label>
                    <select
                      value={ownsOrRents}
                      onChange={(e) => setOwnsOrRents(e.target.value as typeof ownsOrRents)}
                      className="w-full px-2.5 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                    >
                      <option value="Own">Own</option>
                      <option value="Rent">Rent</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Household Size
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={householdSize}
                      onChange={(e) => setHouseholdSize(e.target.value)}
                      className="w-full px-2.5 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Fenced Yard?
                    </label>
                    <select
                      value={hasYard}
                      onChange={(e) => setHasYard(e.target.value as typeof hasYard)}
                      className="w-full px-2.5 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                    >
                      <option value="Yes">Yes</option>
                      <option value="No">No</option>
                    </select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Pet Experience
                    </label>
                    <select
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      className="w-full px-2.5 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                    >
                      <option value="Owned dogs/cats before">Owned pets before</option>
                      <option value="First-time adopter">First-time adopter</option>
                      <option value="Multi-pet household">Multi-pet household</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Hours Alone Daily
                    </label>
                    <select
                      value={hoursAlone}
                      onChange={(e) => setHoursAlone(e.target.value)}
                      className="w-full px-2.5 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                    >
                      <option value="0–2 hours">0–2 hours</option>
                      <option value="2–4 hours">2–4 hours</option>
                      <option value="4–8 hours">4–8 hours</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#23332C] mb-1">
                      Interview Availability
                    </label>
                    <select
                      value={visitTime}
                      onChange={(e) => setVisitTime(e.target.value as typeof visitTime)}
                      className="w-full px-2.5 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                    >
                      <option value="Weekends">Weekends</option>
                      <option value="Weekdays">Weekdays</option>
                      <option value="Anytime">Anytime</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#23332C] mb-1">
                    Current Pets at Home (if any)
                  </label>
                  <input
                    type="text"
                    value={otherPets}
                    onChange={(e) => setOtherPets(e.target.value)}
                    placeholder="Species, temperament, and vaccination status"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#23332C] mb-1">
                    Long-Term Care &amp; Home Readiness Statement *
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Explain how your household will provide lifelong nutrition, shelter, and annual veterinary care."
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                </div>

                <div className="space-y-2.5 pt-2 border-t border-stone-200 text-xs text-stone-700">
                  <div className="flex items-start gap-2">
                    <input
                      id="agree-screening"
                      type="checkbox"
                      checked={agreedHomeVisit}
                      onChange={(e) => setAgreedHomeVisit(e.target.checked)}
                      className="mt-0.5 rounded border-stone-400 text-[#3E6F58] cursor-pointer"
                    />
                    <div className="leading-relaxed">
                      <label htmlFor="agree-screening" className="cursor-pointer">
                        I agree to our{' '}
                      </label>
                      <button
                        type="button"
                        onClick={() => setActivePolicy('screening')}
                        className="underline font-semibold text-[#3E6F58] hover:text-[#23332C] cursor-pointer"
                      >
                        manual screening and home checks policy
                      </button>
                      <label htmlFor="agree-screening" className="cursor-pointer">
                        . *
                      </label>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <input
                      id="agree-welfare"
                      type="checkbox"
                      checked={agreedLifetimeCare}
                      onChange={(e) => setAgreedLifetimeCare(e.target.checked)}
                      className="mt-0.5 rounded border-stone-400 text-[#3E6F58] cursor-pointer"
                    />
                    <div className="leading-relaxed">
                      <label htmlFor="agree-welfare" className="cursor-pointer">
                        I commit to permanent custody and lifelong care under{' '}
                      </label>
                      <button
                        type="button"
                        onClick={() => setActivePolicy('welfare')}
                        className="underline font-semibold text-[#3E6F58] hover:text-[#23332C] cursor-pointer"
                      >
                        RA 8485 / RA 10631 (Animal Welfare Act)
                      </button>
                      <label htmlFor="agree-welfare" className="cursor-pointer">
                        . *
                      </label>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <input
                      id="agree-rabies"
                      type="checkbox"
                      checked={agreedRabiesCompliance}
                      onChange={(e) => setAgreedRabiesCompliance(e.target.checked)}
                      className="mt-0.5 rounded border-stone-400 text-[#3E6F58] cursor-pointer"
                    />
                    <div className="leading-relaxed">
                      <label htmlFor="agree-rabies" className="cursor-pointer">
                        I acknowledge annual vaccination and containment duties under{' '}
                      </label>
                      <button
                        type="button"
                        onClick={() => setActivePolicy('rabies')}
                        className="underline font-semibold text-[#3E6F58] hover:text-[#23332C] cursor-pointer"
                      >
                        RA 9482 (Anti-Rabies Act)
                      </button>
                      <label htmlFor="agree-rabies" className="cursor-pointer">
                        . *
                      </label>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <input
                      id="agree-privacy"
                      type="checkbox"
                      checked={agreedPrivacy}
                      onChange={(e) => setAgreedPrivacy(e.target.checked)}
                      className="mt-0.5 rounded border-stone-400 text-[#3E6F58] cursor-pointer"
                    />
                    <div className="leading-relaxed">
                      <label htmlFor="agree-privacy" className="cursor-pointer">
                        I consent to screening record storage under the{' '}
                      </label>
                      <button
                        type="button"
                        onClick={() => setActivePolicy('privacy')}
                        className="underline font-semibold text-[#3E6F58] hover:text-[#23332C] cursor-pointer"
                      >
                        RA 10173 Data Privacy Policy
                      </button>
                      <label htmlFor="agree-privacy" className="cursor-pointer">
                        . *
                      </label>
                    </div>
                  </div>
                </div>

                {error && <p className="text-xs text-red-700 font-semibold">{error}</p>}

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedAnimal(null)}
                    className="px-4 py-2 text-xs font-semibold text-stone-700 border border-stone-300 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 bg-[#3E6F58] hover:bg-[#315946] text-white text-xs sm:text-sm font-semibold rounded-lg disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? 'Submitting...' : 'Submit Permanent Adoption Application'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <PolicyModal policyKey={activePolicy} onClose={() => setActivePolicy(null)} />
    </section>
  );
}

'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ADMIN_EMAIL, auth, db, googleProvider } from '@/lib/firebase';
import {
  AdoptionRecord,
  AdoptionStatus,
  AnimalRecord,
  AnimalStatus,
  ReportRecord,
  ReportStatus,
  STARTER_ANIMALS,
} from '@/lib/types';
import { capitalizeWords, formatTimestamp, resizeImage } from '@/lib/utils';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';

type AdminTab = 'reports' | 'adoptions' | 'animals';

const NEXT_REPORT_ACTION: Record<ReportStatus, { label: string; next: ReportStatus } | null> = {
  new: { label: 'Dispatch Team', next: 'dispatched' },
  dispatched: { label: 'Mark Rescued', next: 'rescued' },
  rescued: { label: 'Close Case', next: 'closed' },
  closed: null,
};

function googleMapsLink(r: ReportRecord): string {
  if (typeof r.lat === 'number' && typeof r.lng === 'number') {
    return `https://www.google.com/maps?q=${r.lat},${r.lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.address || '')}`;
}

function exportCsv(rows: Record<string, unknown>[], filename: string) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]).filter((k) => !['photo', 'createdAt', 'updatedAt'].includes(k));
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `${filename}.csv`;
  a.click();
}

export default function AdminConsolePage() {
  // Auth state: both server passcode (bearer token in memory) & verified Google Admin account
  const [bearerToken, setBearerToken] = useState<string>('');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Console state
  const [tab, setTab] = useState<AdminTab>('reports');
  const [reportFilter, setReportFilter] = useState<'all' | ReportStatus>('all');
  const [adoptionFilter, setAdoptionFilter] = useState<'all' | AdoptionStatus>('all');
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [adoptions, setAdoptions] = useState<AdoptionRecord[]>([]);
  const [animals, setAnimals] = useState<AnimalRecord[]>([]);
  const [toast, setToast] = useState('');
  const [soundOn, setSoundOn] = useState(false);

  // Add Animal form state
  const [animalName, setAnimalName] = useState('');
  const [animalSpecies, setAnimalSpecies] = useState('Dog');
  const [animalAgeNum, setAnimalAgeNum] = useState('1');
  const [animalAgeUnit, setAnimalAgeUnit] = useState<'Months' | 'Years'>('Years');
  const [animalSex, setAnimalSex] = useState<'Male' | 'Female'>('Male');
  const [animalDesc, setAnimalDesc] = useState('');
  const [animalPhotoUrl, setAnimalPhotoUrl] = useState('');
  const [animalPhotoFile, setAnimalPhotoFile] = useState<File | null>(null);
  const [vaccinated, setVaccinated] = useState(true);
  const [rabiesVaccinated, setRabiesVaccinated] = useState(true);
  const [spayedNeutered, setSpayedNeutered] = useState(false);
  const [medicalNotes, setMedicalNotes] = useState('');
  const [savingAnimal, setSavingAnimal] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundRef = useRef(false);
  const initialLoadRef = useRef({ reports: false, adoptions: false });
  const prevCountsRef = useRef({ reports: 0, adoptions: 0 });

  const isAdminGoogle = Boolean(
    googleUser &&
      googleUser.emailVerified &&
      googleUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );
  const unlocked = Boolean(bearerToken && isAdminGoogle);

  const playChime = () => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    [880, 1175, 1480].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.12;
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  };

  const toggleSound = () => {
    if (!soundOn) {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = audioCtxRef.current || new AudioCtor();
      audioCtxRef.current.resume();
      playChime();
    }
    soundRef.current = !soundOn;
    setSoundOn(!soundOn);
  };

  useEffect(() => {
    fetch('/api/admin/auth')
      .then((r) => r.json())
      .then((data: { needsSetup?: boolean }) => setNeedsSetup(Boolean(data.needsSetup)))
      .catch(() => {});

    const unsub = onAuthStateChanged(auth, (u) => {
      setGoogleUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Sync public stats counter whenever live admin collections update
  const syncPublicStats = async (
    nextReports: ReportRecord[],
    nextAnimals: AnimalRecord[],
  ) => {
    if (!isAdminGoogle) return;
    const rescuedCount = nextReports.filter((r) => r.status === 'rescued' || r.status === 'closed').length;
    const adoptedCount = nextAnimals.filter((a) => a.status === 'adopted').length;
    const availableCount = nextAnimals.filter((a) => a.status === 'available').length;
    try {
      await setDoc(doc(db, 'stats', 'public'), {
        rescuedCount,
        adoptedCount,
        availableCount,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore if concurrent update
    }
  };

  // Real-time Firestore listeners once unlocked
  useEffect(() => {
    if (!authReady || !unlocked) return;

    const qReports = query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(100));
    const unsubReports = onSnapshot(
      qReports,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReportRecord, 'id'>) }));
        if (initialLoadRef.current.reports && list.length > prevCountsRef.current.reports) {
          setToast('New stray animal report received');
          if (soundRef.current) playChime();
          setTimeout(() => setToast(''), 5000);
        }
        initialLoadRef.current.reports = true;
        prevCountsRef.current.reports = list.length;
        setReports(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reports'),
    );

    const qAdoptions = query(collection(db, 'adoption_requests'), orderBy('createdAt', 'desc'), limit(100));
    const unsubAdoptions = onSnapshot(
      qAdoptions,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdoptionRecord, 'id'>) }));
        if (initialLoadRef.current.adoptions && list.length > prevCountsRef.current.adoptions) {
          setToast('New adoption application received');
          if (soundRef.current) playChime();
          setTimeout(() => setToast(''), 5000);
        }
        initialLoadRef.current.adoptions = true;
        prevCountsRef.current.adoptions = list.length;
        setAdoptions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'adoption_requests'),
    );

    const qAnimals = query(collection(db, 'animals'), orderBy('createdAt', 'desc'), limit(100));
    const unsubAnimals = onSnapshot(
      qAnimals,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AnimalRecord, 'id'>) }));
        setAnimals(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'animals'),
    );

    return () => {
      unsubReports();
      unsubAdoptions();
      unsubAnimals();
    };
  }, [authReady, unlocked]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
      } else {
        setBearerToken(data.token);
        setNeedsSetup(false);
        setPassword('');
      }
    } catch {
      setAuthError('Could not reach verification endpoint.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleAdminSignIn = async () => {
    setAuthError('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
        setAuthError(`Signed in as ${cred.user.email}. Only ${ADMIN_EMAIL} is authorized for admin writes.`);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  };

  const handleReportStatus = async (report: ReportRecord, nextStatus: ReportStatus) => {
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'reports', report.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'tracking', report.code), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      const updated = reports.map((r) => (r.id === report.id ? { ...r, status: nextStatus } : r));
      await syncPublicStats(updated, animals);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${report.id}`);
    }
  };

  const handleAdoptionStatus = async (req: AdoptionRecord, nextStatus: AdoptionStatus) => {
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'adoption_requests', req.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'tracking', req.code), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      if (nextStatus === 'approved' && req.animalId) {
        batch.update(doc(db, 'animals', req.animalId), {
          status: 'adopted',
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      const updatedAnimals =
        nextStatus === 'approved'
          ? animals.map((a) => (a.id === req.animalId ? { ...a, status: 'adopted' as AnimalStatus } : a))
          : animals;
      await syncPublicStats(reports, updatedAnimals);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `adoption_requests/${req.id}`);
    }
  };

  const handleAddAnimal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!animalName.trim()) return;
    setSavingAnimal(true);
    try {
      const uploadedPhoto = await resizeImage(animalPhotoFile, 720);
      const finalPhoto = uploadedPhoto || animalPhotoUrl.trim();
      const ageNum = Math.max(0, Number(animalAgeNum) || 1);
      const unitLabel = ageNum === 1 ? animalAgeUnit.replace(/s$/, '') : animalAgeUnit;

      const docRef = await addDoc(collection(db, 'animals'), {
        name: capitalizeWords(animalName).slice(0, 80),
        species: capitalizeWords(animalSpecies || 'Dog').slice(0, 40),
        age: `${ageNum} ${unitLabel}`.slice(0, 40),
        sex: animalSex,
        description: animalDesc.trim().slice(0, 1000),
        photo: finalPhoto.slice(0, 400000),
        status: 'available',
        vaccinated,
        rabiesVaccinated,
        spayedNeutered,
        medicalNotes: medicalNotes.trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const nextAnimals: AnimalRecord[] = [
        {
          id: docRef.id,
          name: capitalizeWords(animalName),
          species: capitalizeWords(animalSpecies || 'Dog'),
          age: `${ageNum} ${unitLabel}`,
          sex: animalSex,
          description: animalDesc.trim(),
          photo: finalPhoto,
          status: 'available',
          vaccinated,
          rabiesVaccinated,
          spayedNeutered,
          medicalNotes: medicalNotes.trim(),
        },
        ...animals,
      ];
      await syncPublicStats(reports, nextAnimals);

      setAnimalName('');
      setAnimalDesc('');
      setAnimalPhotoUrl('');
      setAnimalPhotoFile(null);
      setMedicalNotes('');
      setToast('Animal added and synced live to the public catalog');
      setTimeout(() => setToast(''), 4000);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'animals');
    } finally {
      setSavingAnimal(false);
    }
  };

  const handleSeedStarterAnimals = async () => {
    setSavingAnimal(true);
    try {
      const batch = writeBatch(db);
      const added: AnimalRecord[] = [];
      for (const sample of STARTER_ANIMALS) {
        const ref = doc(collection(db, 'animals'));
        batch.set(ref, {
          ...sample,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        added.push({ id: ref.id, ...sample });
      }
      await batch.commit();
      await syncPublicStats(reports, [...added, ...animals]);
      setToast('3 starter animals added and synced live');
      setTimeout(() => setToast(''), 4000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'animals');
    } finally {
      setSavingAnimal(false);
    }
  };

  const handleAnimalUpdate = async (id: string, patch: Partial<AnimalRecord>) => {
    try {
      await updateDoc(doc(db, 'animals', id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      const updated = animals.map((a) => (a.id === id ? { ...a, ...patch } : a));
      await syncPublicStats(reports, updated);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `animals/${id}`);
    }
  };

  const handleDeleteAnimal = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'animals', id));
      const updated = animals.filter((a) => a.id !== id);
      await syncPublicStats(reports, updated);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `animals/${id}`);
    }
  };

  // Sign-In Screen
  if (!unlocked) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-stone-200 rounded-2xl p-8 shadow-xs space-y-6">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700">
              <Lock className="w-4 h-4" />
              Pawhaven Operations
            </div>
            <h1 className="text-2xl font-bold text-stone-900 mt-1">Staff Admin Sign In</h1>
            <p className="text-sm text-stone-600 mt-1">
              Verify both your staff password and authorized Google admin account to manage live shelter records.
            </p>
          </div>

          {/* Step 1: Server Passcode with Visibility Toggle */}
          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-stone-700">
                1. {needsSetup ? 'Set Initial Admin Password (8+ chars)' : 'Admin Password'}
              </label>
              {bearerToken && (
                <span className="text-xs font-semibold text-emerald-700">Verified</span>
              )}
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={bearerToken ? 'Password verified' : 'Enter staff password'}
                disabled={Boolean(bearerToken)}
                required={!bearerToken}
                className="w-full pl-3.5 pr-11 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:bg-stone-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-stone-500 hover:text-stone-800 rounded-md cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {!bearerToken && (
              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                {authBusy ? 'Verifying...' : needsSetup ? 'Claim Admin Password' : 'Verify Password'}
              </button>
            )}
          </form>

          {/* Step 2: Authorized Google Account */}
          <div className="pt-4 border-t border-stone-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-700">2. Google Admin Account</span>
              {isAdminGoogle && (
                <span className="text-xs font-semibold text-emerald-700">Connected</span>
              )}
            </div>
            {isAdminGoogle ? (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center justify-between gap-2">
                <span className="truncate font-medium">{googleUser?.email}</span>
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGoogleAdminSignIn}
                className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                Sign in with Admin Google ({ADMIN_EMAIL})
              </button>
            )}
          </div>

          {authError && <p className="text-xs text-red-600 font-medium">{authError}</p>}

          <div className="pt-2 text-center">
            <Link href="/" className="text-xs text-stone-500 hover:text-stone-800">
              Return to Public Site
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const newReportsCount = reports.filter((r) => r.status === 'new').length;
  const pendingAdoptionsCount = adoptions.filter((a) => a.status === 'pending').length;
  const availableAnimalsCount = animals.filter((a) => a.status === 'available').length;
  const rescuedCount = reports.filter((r) => r.status === 'rescued' || r.status === 'closed').length;
  const adoptedCount = animals.filter((a) => a.status === 'adopted').length;

  const visibleReports =
    reportFilter === 'all' ? reports : reports.filter((r) => r.status === reportFilter);
  const visibleAdoptions =
    adoptionFilter === 'all' ? adoptions : adoptions.filter((a) => a.status === adoptionFilter);

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-stone-900 text-stone-100 p-5 flex flex-col gap-6 shrink-0">
        <div>
          <div className="text-lg font-bold tracking-tight text-white">Pawhaven</div>
          <div className="text-xs text-stone-400 mt-0.5 truncate">{googleUser?.email}</div>
        </div>

        <nav className="flex lg:flex-col gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('reports')}
            className={`px-3.5 py-2.5 text-sm font-medium rounded-lg text-left flex items-center justify-between gap-3 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'reports' ? 'bg-emerald-700 text-white' : 'text-stone-300 hover:bg-stone-800'
            }`}
          >
            <span>Rescue Reports</span>
            <span className="font-mono text-xs tabular-nums">{newReportsCount}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('adoptions')}
            className={`px-3.5 py-2.5 text-sm font-medium rounded-lg text-left flex items-center justify-between gap-3 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'adoptions' ? 'bg-emerald-700 text-white' : 'text-stone-300 hover:bg-stone-800'
            }`}
          >
            <span>Adoption Queue</span>
            <span className="font-mono text-xs tabular-nums">{pendingAdoptionsCount}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('animals')}
            className={`px-3.5 py-2.5 text-sm font-medium rounded-lg text-left flex items-center justify-between gap-3 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'animals' ? 'bg-emerald-700 text-white' : 'text-stone-300 hover:bg-stone-800'
            }`}
          >
            <span>Shelter Animals</span>
            <span className="font-mono text-xs tabular-nums">{animals.length}</span>
          </button>
        </nav>

        <div className="lg:mt-auto flex lg:flex-col gap-2">
          <button
            type="button"
            onClick={toggleSound}
            className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg transition-colors cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4" />}
            {soundOn ? 'Alert Chime On' : 'Enable Alert Chime'}
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-stone-300 hover:text-white border border-stone-700 rounded-lg transition-colors"
          >
            View Public Site
          </Link>
          <button
            type="button"
            onClick={async () => {
              setBearerToken('');
              await signOut(auth);
            }}
            className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-stone-300 hover:text-red-300 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 max-w-6xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-200">
          <div>
            <h1 className="text-2xl font-bold text-stone-900">
              {tab === 'reports'
                ? 'Stray Rescue Reports'
                : tab === 'adoptions'
                  ? 'Adoption Screening Queue'
                  : 'Shelter Animals & Medical Care'}
            </h1>
            <p className="text-xs text-stone-500 mt-1">
              Live cloud sync is active. Updates appear immediately for visitors.
            </p>
          </div>

          {(tab === 'reports' || tab === 'adoptions') && (
            <button
              type="button"
              onClick={() =>
                exportCsv(
                  (tab === 'reports' ? reports : adoptions) as unknown as Record<string, unknown>[],
                  `pawhaven-${tab}`,
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-stone-300 hover:bg-stone-50 text-stone-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
        </div>

        {/* KPI Strip */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-5 gap-4">
          {[
            ['New Reports', newReportsCount],
            ['Pending Adoptions', pendingAdoptionsCount],
            ['Pets Ready for Home', availableAnimalsCount],
            ['Rescued Cases', rescuedCount],
            ['Adopted Permanently', adoptedCount],
          ].map(([label, val]) => (
            <div key={String(label)} className="bg-white border border-stone-200 rounded-xl p-4">
              <div className="text-2xl font-bold text-stone-900 tabular-nums">{val}</div>
              <div className="text-xs text-stone-500 mt-0.5">{label}</div>
            </div>
          ))}
        </div>

        {/* Reports Tab */}
        {tab === 'reports' && (
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-1 flex-wrap">
              {(['all', 'new', 'dispatched', 'rescued', 'closed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setReportFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize cursor-pointer ${
                    reportFilter === st
                      ? 'bg-stone-900 text-white'
                      : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
              {visibleReports.length === 0 ? (
                <div className="p-10 text-center text-sm text-stone-500">
                  No rescue reports match this filter yet.
                </div>
              ) : (
                <div className="divide-y divide-stone-200">
                  {visibleReports.map((r) => {
                    const nextAct = NEXT_REPORT_ACTION[r.status];
                    return (
                      <div key={r.id} className="p-5 flex flex-col md:flex-row gap-5 items-start">
                        {r.photo ? (
                          <img
                            src={r.photo}
                            alt={`Report ${r.code}`}
                            className="w-full md:w-28 h-28 object-cover rounded-lg border border-stone-200 shrink-0"
                          />
                        ) : null}

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                            <span className="font-mono font-semibold text-stone-900">{r.code}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {r.species} ({r.animalCount})
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                r.urgency === 'Emergency'
                                  ? 'text-red-700 font-semibold'
                                  : 'text-stone-700 font-medium'
                              }
                            >
                              {r.urgency}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{formatTimestamp(r.createdAt)}</span>
                          </div>
                          <p className="text-sm text-stone-800">{r.description}</p>
                          <div className="text-xs text-stone-600">
                            Injured: {r.injured} · Still there: {r.stillThere} · Account:{' '}
                            {r.accountEmail || r.accountType}
                          </div>
                          <div className="text-xs text-stone-700 pt-1">
                            <span className="font-medium">Location:</span> {r.address}{' '}
                            <a
                              href={googleMapsLink(r)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-emerald-700 hover:underline ml-2"
                            >
                              Open Map <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                          <div className="text-xs text-stone-600">
                            <span className="font-medium">Contact:</span> {r.reporterName || 'Anonymous'} ·{' '}
                            {r.contact}
                          </div>
                        </div>

                        <div className="flex md:flex-col items-center md:items-end gap-2 shrink-0">
                          <span className="text-xs font-semibold capitalize text-stone-800">
                            Status: {r.status}
                          </span>
                          {nextAct && (
                            <button
                              type="button"
                              onClick={() => handleReportStatus(r, nextAct.next)}
                              className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              {nextAct.label}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Adoptions Tab */}
        {tab === 'adoptions' && (
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-1 flex-wrap">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setAdoptionFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize cursor-pointer ${
                    adoptionFilter === st
                      ? 'bg-stone-900 text-white'
                      : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
              {visibleAdoptions.length === 0 ? (
                <div className="p-10 text-center text-sm text-stone-500">
                  No adoption applications match this filter.
                </div>
              ) : (
                <div className="divide-y divide-stone-200">
                  {visibleAdoptions.map((req) => (
                    <div key={req.id} className="p-5 flex flex-col md:flex-row justify-between gap-4">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                          <span className="font-mono font-semibold text-stone-900">{req.code}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-emerald-800">Adopt {req.animalName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatTimestamp(req.createdAt)}</span>
                        </div>
                        <div className="text-sm font-semibold text-stone-900">
                          {req.applicantName} (Age {req.age}) · {req.contact}
                        </div>
                        <div className="text-xs text-stone-600">
                          {req.city} · {req.housing} ({req.ownsOrRents}) · Household: {req.householdSize} · Yard:{' '}
                          {req.hasYard} · Alone: {req.hoursAlone}
                        </div>
                        <p className="text-sm text-stone-700 pt-1">{req.reason}</p>
                        <div className="text-xs text-stone-500">
                          Screening window: {req.visitTime} · Account: {req.accountEmail || req.accountType}
                        </div>
                      </div>

                      <div className="flex md:flex-col items-center md:items-end gap-2 shrink-0">
                        <span className="text-xs font-semibold capitalize text-stone-800">
                          Status: {req.status}
                        </span>
                        {req.status === 'pending' && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleAdoptionStatus(req, 'approved')}
                              className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdoptionStatus(req, 'rejected')}
                              className="px-3.5 py-2 bg-white border border-red-300 text-red-700 hover:bg-red-50 text-xs font-medium rounded-lg cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Shelter Animals Tab */}
        {tab === 'animals' && (
          <div className="mt-6 space-y-6">
            {animals.length === 0 && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-emerald-950">Quick Start Pet Profiles</h3>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    No pets are listed yet. Load our three sample rescue profiles (Biscuit, Mingming, and Mango) in one click to get started.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingAnimal}
                  onClick={handleSeedStarterAnimals}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Load 3 Sample Pets
                </button>
              </div>
            )}

            <form
              onSubmit={handleAddAnimal}
              className="bg-white border border-stone-200 rounded-xl p-6 space-y-4"
            >
              <h2 className="text-base font-bold text-stone-900">Add a Pet to the Adoption Catalog</h2>
              <div className="grid sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Name *</label>
                  <input
                    type="text"
                    required
                    value={animalName}
                    onChange={(e) => setAnimalName(e.target.value)}
                    placeholder="e.g. Bantay"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Species *</label>
                  <input
                    type="text"
                    required
                    value={animalSpecies}
                    onChange={(e) => setAnimalSpecies(e.target.value)}
                    placeholder="Dog, Cat..."
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Age *</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      required
                      value={animalAgeNum}
                      onChange={(e) => setAnimalAgeNum(e.target.value)}
                      className="w-20 px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <select
                      value={animalAgeUnit}
                      onChange={(e) => setAnimalAgeUnit(e.target.value as 'Months' | 'Years')}
                      className="flex-1 px-2 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                    >
                      <option>Months</option>
                      <option>Years</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Sex *</label>
                  <select
                    value={animalSex}
                    onChange={(e) => setAnimalSex(e.target.value as 'Male' | 'Female')}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    <option>Male</option>
                    <option>Female</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">About This Pet</label>
                  <textarea
                    rows={3}
                    value={animalDesc}
                    onChange={(e) => setAnimalDesc(e.target.value)}
                    placeholder="Temperament, rescue story, and how they get along with kids or other pets..."
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Medical & Vaccination Notes</label>
                    <input
                      type="text"
                      value={medicalNotes}
                      onChange={(e) => setMedicalNotes(e.target.value)}
                      placeholder="e.g. 5-in-1 & rabies current, dewormed"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  <div className="flex flex-wrap gap-4 pt-1 text-xs text-stone-700">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={vaccinated}
                        onChange={(e) => setVaccinated(e.target.checked)}
                        className="rounded border-stone-300 text-emerald-700"
                      />
                      Vaccinated
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rabiesVaccinated}
                        onChange={(e) => setRabiesVaccinated(e.target.checked)}
                        className="rounded border-stone-300 text-emerald-700"
                      />
                      Anti-Rabies
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={spayedNeutered}
                        onChange={(e) => setSpayedNeutered(e.target.checked)}
                        className="rounded border-stone-300 text-emerald-700"
                      />
                      Spayed/Neutered
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Upload Photo</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setAnimalPhotoFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-stone-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-stone-300 file:text-xs file:font-medium file:bg-stone-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Or Image URL</label>
                  <input
                    type="text"
                    value={animalPhotoUrl}
                    onChange={(e) => setAnimalPhotoUrl(e.target.value)}
                    placeholder="https://... or /images/..."
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingAnimal}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {savingAnimal ? 'Publishing...' : 'Publish Pet Profile'}
              </button>
            </form>

            {/* Shelter Animals List */}
            <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-200">
              {animals.map((a) => (
                <div key={a.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-16 h-16 rounded-lg bg-stone-100 overflow-hidden shrink-0">
                      {a.photo ? (
                        <img src={a.photo} alt={a.name} className="w-full h-full object-cover" />
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-stone-900">
                        {a.name}{' '}
                        <span className="font-normal text-xs text-stone-500">
                          · {a.species} · {a.age} · {a.sex}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 mt-0.5 truncate">{a.description}</p>
                      <div className="flex flex-wrap gap-3 mt-1.5 text-[11px] text-stone-600">
                        <label className="inline-flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={a.vaccinated}
                            onChange={(e) => handleAnimalUpdate(a.id, { vaccinated: e.target.checked })}
                          />
                          Vaccinated
                        </label>
                        <label className="inline-flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={a.rabiesVaccinated}
                            onChange={(e) => handleAnimalUpdate(a.id, { rabiesVaccinated: e.target.checked })}
                          />
                          Rabies
                        </label>
                        <label className="inline-flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={a.spayedNeutered}
                            onChange={(e) => handleAnimalUpdate(a.id, { spayedNeutered: e.target.checked })}
                          />
                          Spayed/Neutered
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={a.status}
                      onChange={(e) => handleAnimalUpdate(a.id, { status: e.target.value as AnimalStatus })}
                      aria-label={`Status for ${a.name}`}
                      className="px-3 py-1.5 text-xs font-medium border border-stone-300 rounded-lg bg-white"
                    >
                      <option value="available">available</option>
                      <option value="pending">pending</option>
                      <option value="adopted">adopted</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDeleteAnimal(a.id)}
                      aria-label={`Delete ${a.name}`}
                      className="p-2 text-stone-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-stone-900 text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

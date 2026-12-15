'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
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
  Activity,
  Check,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  HeartHandshake,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  isBootstrappedSuperAdminEmail,
  SUPER_ADMIN_EMAIL,
  SUPER_ADMIN_EMAILS,
  writeAuditLog,
} from '@/lib/firebase';
import {
  AdoptionRecord,
  AdoptionStatus,
  AnimalRecord,
  AuditLogRecord,
  BiteHistoryStatus,
  CareStage,
  OpsRole,
  PrivacyRequestRecord,
  PrivacyRequestStatus,
  QuarantineStatus,
  ReportRecord,
  ReportStatus,
  StaffRoleRecord,
  STARTER_ANIMALS,
  UserProfile,
} from '@/lib/types';
import {
  ADOPTION_STATUS_META,
  CARE_STAGE_META,
  formatTimestamp,
  OPS_ROLE_LABELS,
  REPORT_STATUS_META,
  resizeImage,
  URGENCY_META,
} from '@/lib/utils';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';

type AdminTab = 'reports' | 'animals' | 'adoptions' | 'roles' | 'privacy' | 'audit';

const NEXT_REPORT_ACTION: Record<ReportStatus, { label: string; next: ReportStatus } | null> = {
  new: { label: 'Verify Sighting', next: 'verified' },
  verified: { label: 'Dispatch Team', next: 'dispatched' },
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

export default function OperationsConsolePage() {
  // Dual Gate: Verified Google Role Auth + Server Console Passcode
  const [bearerToken, setBearerToken] = useState('');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [staffRoleDoc, setStaffRoleDoc] = useState<StaffRoleRecord | null>(null);

  // Navigation & Filters
  const [tab, setTab] = useState<AdminTab>('reports');
  const [reportFilter, setReportFilter] = useState<'all' | ReportStatus>('all');
  const [adoptionFilter, setAdoptionFilter] = useState<'all' | AdoptionStatus>('all');
  const [toast, setToast] = useState('');
  const [soundOn, setSoundOn] = useState(false);

  // Real-Time Collections
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [animals, setAnimals] = useState<AnimalRecord[]>([]);
  const [adoptions, setAdoptions] = useState<AdoptionRecord[]>([]);
  const [staffRoles, setStaffRoles] = useState<StaffRoleRecord[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<UserProfile[]>([]);
  const [privacyRequests, setPrivacyRequests] = useState<PrivacyRequestRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  // Inline editable notes caches
  const [reportNotesDraft, setReportNotesDraft] = useState<Record<string, string>>({});
  const [adoptionNotesDraft, setAdoptionNotesDraft] = useState<Record<string, string>>({});
  const [privacyNotesDraft, setPrivacyNotesDraft] = useState<Record<string, string>>({});

  // Animal Intake Form
  const [animalName, setAnimalName] = useState('');
  const [animalSpecies, setAnimalSpecies] = useState('Dog');
  const [animalBreed, setAnimalBreed] = useState('Aspin (Philippine Native)');
  const [animalAge, setAnimalAge] = useState('1 year');
  const [animalSex, setAnimalSex] = useState<'Male' | 'Female'>('Male');
  const [animalCareStage, setAnimalCareStage] = useState<CareStage>('intake');
  const [animalRescueCode, setAnimalRescueCode] = useState('');
  const [animalDesc, setAnimalDesc] = useState('');
  const [animalPhotoFile, setAnimalPhotoFile] = useState<File | null>(null);
  const [animalVaccinated, setAnimalVaccinated] = useState(true);
  const [animalRabies, setAnimalRabies] = useState(true);
  const [animalRabiesDate, setAnimalRabiesDate] = useState('');
  const [animalDewormed, setAnimalDewormed] = useState(true);
  const [animalSpayed, setAnimalSpayed] = useState(false);
  const [animalQuarantine, setAnimalQuarantine] = useState<QuarantineStatus>('cleared');
  const [animalBiteHistory, setAnimalBiteHistory] = useState<BiteHistoryStatus>('none');
  const [animalMedNotes, setAnimalMedNotes] = useState('');
  const [savingAnimal, setSavingAnimal] = useState(false);

  // Vet Medical Modal / Inline Editor State
  const [editingVetAnimalId, setEditingVetAnimalId] = useState<string | null>(null);
  const [vetDraft, setVetDraft] = useState<{
    vaccinated: boolean;
    rabiesVaccinated: boolean;
    rabiesDate: string;
    dewormed: boolean;
    spayedNeutered: boolean;
    quarantineStatus: QuarantineStatus;
    biteHistory: BiteHistoryStatus;
    medicalNotes: string;
  } | null>(null);

  // Super Admin Role Assignment Form
  const [roleUid, setRoleUid] = useState('');
  const [roleEmail, setRoleEmail] = useState('');
  const [roleDisplayName, setRoleDisplayName] = useState('');
  const [roleValue, setRoleValue] = useState<OpsRole>('staff');
  const [roleDepartment, setRoleDepartment] = useState('Rescue Dispatch & Shelter Care');
  const [roleActive, setRoleActive] = useState(true);
  const [savingRole, setSavingRole] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundRef = useRef(false);
  const initialReportsLoadedRef = useRef(false);
  const prevReportCountRef = useRef(0);

  const opsRole = useMemo<OpsRole | null>(() => {
    if (!googleUser || !googleUser.emailVerified) return null;
    if (isBootstrappedSuperAdminEmail(googleUser.email)) {
      return 'super_admin';
    }
    if (staffRoleDoc?.active) {
      return staffRoleDoc.role;
    }
    return null;
  }, [googleUser, staffRoleDoc]);

  const isSuperAdmin = opsRole === 'super_admin';
  const isStaffOrAdmin = opsRole === 'super_admin' || opsRole === 'staff';
  const unlocked = Boolean(bearerToken && opsRole);

  // Allowed tabs per role
  const allowedTabs = useMemo<{ id: AdminTab; label: string }[]>(() => {
    if (!opsRole) return [];
    if (opsRole === 'vet') {
      return [
        { id: 'animals', label: 'Medical & Rabies Compliance' },
        { id: 'audit', label: 'Audit Logs' },
      ];
    }
    if (opsRole === 'staff') {
      return [
        { id: 'reports', label: 'Rescue Dispatch' },
        { id: 'animals', label: 'Shelter & Sanctuary' },
        { id: 'adoptions', label: 'Adoption Screening' },
        { id: 'audit', label: 'Audit Logs' },
      ];
    }
    return [
      { id: 'reports', label: 'Rescue Dispatch' },
      { id: 'animals', label: 'Shelter & Sanctuary' },
      { id: 'adoptions', label: 'Adoption Screening' },
      { id: 'roles', label: 'Role Hierarchy' },
      { id: 'privacy', label: 'Privacy & Governance' },
      { id: 'audit', label: 'Audit Logs' },
    ];
  }, [opsRole]);

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.some((t) => t.id === tab)) {
      setTab(allowedTabs[0].id);
    }
  }, [allowedTabs, tab]);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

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
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  };

  const toggleSound = () => {
    if (!soundOn) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

  useEffect(() => {
    if (!googleUser || !googleUser.emailVerified) {
      setStaffRoleDoc(null);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'staff_roles', googleUser.uid),
      (snap) => {
        setStaffRoleDoc(snap.exists() ? (snap.data() as StaffRoleRecord) : null);
      },
      () => setStaffRoleDoc(null),
    );
    return () => unsub();
  }, [googleUser?.uid, googleUser?.emailVerified]);

  const syncPublicStats = async (nextReports: ReportRecord[], nextAnimals: AnimalRecord[]) => {
    if (!isStaffOrAdmin) return;
    const activeReportsCount = nextReports.filter(
      (r) => r.status === 'new' || r.status === 'verified' || r.status === 'dispatched',
    ).length;
    const rescuedCount = nextReports.filter(
      (r) => r.status === 'rescued' || r.status === 'closed',
    ).length;
    const adoptedCount = nextAnimals.filter((a) => a.careStage === 'adopted').length;
    const availableCount = nextAnimals.filter((a) => a.careStage === 'available').length;
    const sanctuaryCount = nextAnimals.filter((a) => a.careStage === 'sanctuary').length;

    try {
      await setDoc(doc(db, 'stats', 'public'), {
        rescuedCount,
        adoptedCount,
        availableCount,
        sanctuaryCount,
        activeReportsCount,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore concurrent update race
    }
  };

  // Real-Time Firestore Streams gated strictly by verified opsRole
  useEffect(() => {
    if (!unlocked || !opsRole) return;
    const unsubs: (() => void)[] = [];

    // All ops members (staff, vet, super_admin) read animals and audit_logs
    unsubs.push(
      onSnapshot(
        query(collection(db, 'animals'), orderBy('createdAt', 'desc')),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AnimalRecord, 'id'>),
          }));
          setAnimals(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'animals'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(80)),
        (snap) => {
          setAuditLogs(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<AuditLogRecord, 'id'>),
            })),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'audit_logs'),
      ),
    );

    if (isStaffOrAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(80)),
          (snap) => {
            const list = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ReportRecord, 'id'>),
            }));
            if (initialReportsLoadedRef.current && list.length > prevReportCountRef.current) {
              if (soundRef.current) playChime();
            }
            initialReportsLoadedRef.current = true;
            prevReportCountRef.current = list.length;
            setReports(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'reports'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'adoption_requests'), orderBy('createdAt', 'desc'), limit(80)),
          (snap) => {
            setAdoptions(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<AdoptionRecord, 'id'>),
              })),
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'adoption_requests'),
        ),
      );
    }

    if (isSuperAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'staff_roles'), orderBy('updatedAt', 'desc')),
          (snap) => {
            setStaffRoles(snap.docs.map((d) => d.data() as StaffRoleRecord));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'staff_roles'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), orderBy('updatedAt', 'desc'), limit(60)),
          (snap) => {
            setRegisteredUsers(snap.docs.map((d) => d.data() as UserProfile));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'privacy_requests'), orderBy('createdAt', 'desc'), limit(50)),
          (snap) => {
            setPrivacyRequests(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<PrivacyRequestRecord, 'id'>),
              })),
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'privacy_requests'),
        ),
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [unlocked, opsRole, isStaffOrAdmin, isSuperAdmin]);

  const handlePasswordUnlock = async (e: React.FormEvent) => {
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
        setAuthError(data.error || 'Unable to verify console passcode.');
        return;
      }
      setBearerToken(data.token);
      setNeedsSetup(false);
      setPassword('');
    } catch {
      setAuthError('Network error while verifying passcode.');
    } finally {
      setAuthBusy(false);
    }
  };

  // --- Mutations ---

  const handleAdvanceReport = async (r: ReportRecord, nextStatus: ReportStatus) => {
    if (!googleUser || !opsRole) return;
    const note = (reportNotesDraft[r.id] ?? r.staffNotes ?? '').trim().slice(0, 500);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'reports', r.id), {
        status: nextStatus,
        assignedStaffEmail: (googleUser.email || '').slice(0, 120),
        staffNotes: note,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'tracking', r.code), {
        status: nextStatus,
        summaryNote: (note || REPORT_STATUS_META[nextStatus].description).slice(0, 200),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      await writeAuditLog({
        actorUid: googleUser.uid,
        actorEmail: googleUser.email || 'staff',
        actorRole: opsRole,
        action: `report_${nextStatus}`,
        targetType: 'report',
        targetId: r.code,
        summary: `Updated rescue case ${r.code} (${r.species}) to ${nextStatus}.`,
      });

      const updatedReports = reports.map((item) =>
        item.id === r.id ? { ...item, status: nextStatus } : item,
      );
      await syncPublicStats(updatedReports, animals);
      showNotice(`Case ${r.code} updated to ${REPORT_STATUS_META[nextStatus].label}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${r.id}`);
    }
  };

  const handleDeleteReport = async (r: ReportRecord) => {
    if (!isSuperAdmin || !googleUser || !opsRole) return;
    try {
      await deleteDoc(doc(db, 'reports', r.id));
      await deleteDoc(doc(db, 'tracking', r.code)).catch(() => {});
      await writeAuditLog({
        actorUid: googleUser.uid,
        actorEmail: googleUser.email || 'admin',
        actorRole: opsRole,
        action: 'report_deleted',
        targetType: 'report',
        targetId: r.code,
        summary: `Deleted report ${r.code}.`,
      });
      showNotice(`Deleted report ${r.code}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `reports/${r.id}`);
    }
  };

  const handleSeedStarterAnimals = async () => {
    if (!isStaffOrAdmin || !googleUser || !opsRole) return;
    try {
      const batch = writeBatch(db);
      STARTER_ANIMALS.forEach((animal) => {
        const ref = doc(collection(db, 'animals'));
        batch.set(ref, {
          ...animal,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      await writeAuditLog({
        actorUid: googleUser.uid,
        actorEmail: googleUser.email || 'staff',
        actorRole: opsRole,
        action: 'animals_seeded',
        targetType: 'animal',
        targetId: 'starter_pack',
        summary: `Initialized ${STARTER_ANIMALS.length} starter shelter & sanctuary records.`,
      });
      showNotice('Starter shelter & sanctuary registry added.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'animals');
    }
  };

  const handleAddAnimal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isStaffOrAdmin || !googleUser || !opsRole) return;
    if (animalName.trim().length < 1) return;

    setSavingAnimal(true);
    try {
      const photo = await resizeImage(animalPhotoFile, 720);
      const ref = doc(collection(db, 'animals'));
      await setDoc(ref, {
        name: animalName.trim().slice(0, 80),
        species: animalSpecies.slice(0, 40),
        breedOrType: animalBreed.trim().slice(0, 60),
        age: (animalAge.trim() || '1 year').slice(0, 40),
        sex: animalSex,
        careStage: animalCareStage,
        intakeDate: new Date().toISOString().slice(0, 10),
        rescueCode: animalRescueCode.trim().toUpperCase().slice(0, 20),
        description: animalDesc.trim().slice(0, 1200),
        photo,
        vaccinated: animalVaccinated,
        rabiesVaccinated: animalRabies,
        rabiesDate: animalRabiesDate.trim().slice(0, 40),
        dewormed: animalDewormed,
        spayedNeutered: animalSpayed,
        quarantineStatus: animalQuarantine,
        biteHistory: animalBiteHistory,
        medicalNotes: animalMedNotes.trim().slice(0, 800),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await writeAuditLog({
        actorUid: googleUser.uid,
        actorEmail: googleUser.email || 'staff',
        actorRole: opsRole,
        action: 'animal_intake_created',
        targetType: 'animal',
        targetId: ref.id,
        summary: `Registered ${animalName.trim()} (${animalSpecies}) in stage ${animalCareStage}.`,
      });

      setAnimalName('');
      setAnimalRescueCode('');
      setAnimalDesc('');
      setAnimalMedNotes('');
      setAnimalPhotoFile(null);
      showNotice('Animal intake record created.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'animals');
    } finally {
      setSavingAnimal(false);
    }
  };

  const handleCareStageChange = async (animal: AnimalRecord, nextStage: CareStage) => {
    if (!isStaffOrAdmin || !googleUser || !opsRole) return;
    try {
      await updateDoc(doc(db, 'animals', animal.id), {
        careStage: nextStage,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog({
        actorUid: googleUser.uid,
        actorEmail: googleUser.email || 'staff',
        actorRole: opsRole,
        action: 'animal_stage_updated',
        targetType: 'animal',
        targetId: animal.id,
        summary: `Moved ${animal.name} to ${CARE_STAGE_META[nextStage].label}.`,
      });
      const updated = animals.map((a) => (a.id === animal.id ? { ...a, careStage: nextStage } : a));
      await syncPublicStats(reports, updated);
      showNotice(`${animal.name} updated to ${CARE_STAGE_META[nextStage].label}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `animals/${animal.id}`);
    }
  };

  const openVetEditor = (animal: AnimalRecord) => {
    setEditingVetAnimalId(animal.id);
    setVetDraft({
      vaccinated: Boolean(animal.vaccinated),
      rabiesVaccinated: Boolean(animal.rabiesVaccinated),
      rabiesDate: animal.rabiesDate || '',
      dewormed: Boolean(animal.dewormed),
      spayedNeutered: Boolean(animal.spayedNeutered),
      quarantineStatus: animal.quarantineStatus || 'cleared',
      biteHistory: animal.biteHistory || 'none',
      medicalNotes: animal.medicalNotes || '',
    });
  };

  const handleSaveVetMedical = async (animal: AnimalRecord) => {
    if (!vetDraft || !googleUser || !opsRole) return;
    try {
      // Strictly restricted to the 8 medical/rabies compliance fields permitted for Veterinarians
      await updateDoc(doc(db, 'animals', animal.id), {
        vaccinated: vetDraft.vaccinated,
        rabiesVaccinated: vetDraft.rabiesVaccinated,
        rabiesDate: vetDraft.rabiesDate.trim().slice(0, 40),
        dewormed: vetDraft.dewormed,
        spayedNeutered: vetDraft.spayedNeutered,
        quarantineStatus: vetDraft.quarantineStatus,
        biteHistory: vetDraft.biteHistory,
        medicalNotes: vetDraft.medicalNotes.trim().slice(0, 800),
        updatedAt: serverTimestamp(),
      });

      await writeAuditLog({
        actorUid: googleUser.uid,
        actorEmail: googleUser.email || 'vet',
        actorRole: opsRole,
        action: 'animal_medical_updated',
        targetType: 'animal',
        targetId: animal.id,
        summary: `Updated veterinary & RA 9482 rabies records for ${animal.name} (Quarantine: ${vetDraft.quarantineStatus}).`,
      });

      setEditingVetAnimalId(null);
      setVetDraft(null);
      showNotice(`Medical & rabies compliance saved for ${animal.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `animals/${animal.id}`);
    }
  };

  const handleDeleteAnimal = async (animal: AnimalRecord) => {
    if (!isSuperAdmin || !googleUser || !opsRole) return;
    try {
      await deleteDoc(doc(db, 'animals', animal.id));
      await writeAuditLog({
        actorUid: googleUser.uid,
        actorEmail: googleUser.email || 'admin',
        actorRole: opsRole,
        action: 'animal_deleted',
        targetType: 'animal',
        targetId: animal.id,
        summary: `Removed ${animal.name} from animal registry.`,
      });
      showNotice(`Removed ${animal.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `animals/${animal.id}`);
    }
  };

  const handleUpdateAdoption = async (req: AdoptionRecord, nextStatus: AdoptionStatus) => {
    if (!googleUser || !opsRole) return;
    if ((nextStatus === 'approved' || nextStatus === 'rejected') && !isSuperAdmin) return;

    const note = (adoptionNotesDraft[req.id] ?? req.reviewNotes ?? '').trim().slice(0, 500);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'adoption_requests', req.id), {
        status: nextStatus,
        reviewNotes: note,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'tracking', req.code), {
        status: nextStatus,
        summaryNote: (note || ADOPTION_STATUS_META[nextStatus].description).slice(0, 200),
        updatedAt: serverTimestamp(),
      });

      if (nextStatus === 'screening') {
        batch.update(doc(db, 'animals', req.animalId), {
          careStage: 'pending_adoption',
          updatedAt: serverTimestamp(),
        });
      } else if (nextStatus === 'approved') {
        batch.update(doc(db, 'animals', req.animalId), {
          careStage: 'adopted',
          updatedAt: serverTimestamp(),
        });
      } else if (nextStatus === 'rejected') {
        batch.update(doc(db, 'animals', req.animalId), {
          careStage: 'available',
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      await writeAuditLog({
        actorUid: googleUser.uid,
        actorEmail: googleUser.email || 'staff',
        actorRole: opsRole,
        action: `adoption_${nextStatus}`,
        targetType: 'adoption',
        targetId: req.code,
        summary: `Updated adoption screening ${req.code} (${req.animalName}) to ${nextStatus}.`,
      });

      showNotice(`Application ${req.code} marked ${ADOPTION_STATUS_META[nextStatus].label}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `adoption_requests/${req.id}`);
    }
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !googleUser || !opsRole) return;
    const cleanUid = roleUid.trim();
    const cleanEmail = roleEmail.trim();
    const cleanName = roleDisplayName.trim();
    if (!cleanUid || !cleanEmail || !cleanName) return;

    setSavingRole(true);
    try {
      const existing = staffRoles.find((r) => r.uid === cleanUid);
      if (!existing) {
        await setDoc(doc(db, 'staff_roles', cleanUid), {
          uid: cleanUid,
          email: cleanEmail.slice(0, 120),
          displayName: cleanName.slice(0, 80),
          role: roleValue,
          department: roleDepartment.trim().slice(0, 80) || 'Operations',
          active: roleActive,
          assignedBy: (googleUser.email || SUPER_ADMIN_EMAIL).slice(0, 120),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'staff_roles', cleanUid), {
          displayName: cleanName.slice(0, 80),
          role: roleValue,
          department: roleDepartment.trim().slice(0, 80) || 'Operations',
          active: roleActive,
          assignedBy: (googleUser.email || SUPER_ADMIN_EMAIL).slice(0, 120),
          updatedAt: serverTimestamp(),
        });
      }

      await writeAuditLog({
        actorUid: googleUser.uid,
        actorEmail: googleUser.email || SUPER_ADMIN_EMAIL,
        actorRole: opsRole,
        action: 'staff_role_saved',
        targetType: 'staff_role',
        targetId: cleanUid,
        summary: `Assigned ${OPS_ROLE_LABELS[roleValue]} (${roleActive ? 'Active' : 'Suspended'}) to ${cleanEmail}.`,
      });

      setRoleUid('');
      setRoleEmail('');
      setRoleDisplayName('');
      showNotice(`Role updated for ${cleanName}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `staff_roles/${cleanUid}`);
    } finally {
      setSavingRole(false);
    }
  };

  const handleToggleRoleActive = async (item: StaffRoleRecord) => {
    if (!isSuperAdmin || !googleUser || !opsRole) return;
    try {
      await updateDoc(doc(db, 'staff_roles', item.uid), {
        active: !item.active,
        assignedBy: (googleUser.email || SUPER_ADMIN_EMAIL).slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog({
        actorUid: googleUser.uid,
        actorEmail: googleUser.email || SUPER_ADMIN_EMAIL,
        actorRole: opsRole,
        action: 'staff_role_toggled',
        targetType: 'staff_role',
        targetId: item.uid,
        summary: `${!item.active ? 'Activated' : 'Suspended'} ${OPS_ROLE_LABELS[item.role]} access for ${item.email}.`,
      });
      showNotice(`${item.displayName} is now ${!item.active ? 'active' : 'suspended'}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `staff_roles/${item.uid}`);
    }
  };

  const handleResolvePrivacy = async (
    req: PrivacyRequestRecord,
    nextStatus: PrivacyRequestStatus,
  ) => {
    if (!isSuperAdmin || !googleUser || !opsRole) return;
    const note = (privacyNotesDraft[req.id] ?? req.resolutionNote ?? '').trim().slice(0, 500);
    try {
      await updateDoc(doc(db, 'privacy_requests', req.id), {
        status: nextStatus,
        resolutionNote: note,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog({
        actorUid: googleUser.uid,
        actorEmail: googleUser.email || SUPER_ADMIN_EMAIL,
        actorRole: opsRole,
        action: `privacy_${nextStatus}`,
        targetType: 'privacy_request',
        targetId: req.id,
        summary: `Updated RA 10173 ${req.requestType} request for ${req.accountEmail} to ${nextStatus}.`,
      });
      showNotice(`Privacy request marked ${nextStatus.replace('_', ' ')}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `privacy_requests/${req.id}`);
    }
  };

  // --- Gate Render ---
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center p-6 text-sm text-stone-600">
        Verifying operations credentials...
      </div>
    );
  }

  if (!unlocked) {
    return (
      <main className="min-h-screen bg-linear-to-b from-[#EAF1EB] via-[#F3F6F2] to-[#FAF8F4] text-[#23332C] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white text-[#23332C] rounded-2xl border border-[#DCE4DC] p-7 sm:p-8 shadow-lg space-y-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#3E6F58]">
              Role-Gated Operations Portal
            </span>
            <Link href="/" className="text-xs font-semibold text-stone-600 hover:text-[#23332C]">
              Return to Public Site
            </Link>
          </div>

          <div>
            <h1 className="text-2xl font-semibold text-[#23332C]">
              Pawhaven Operations Console
            </h1>
            <p className="text-sm text-stone-600 mt-1">
              Access is restricted by verified Google identity, role hierarchy (Super Admin,
              Shelter Staff, Partner Vet), and console passcode.
            </p>
          </div>

          {/* Step 1: Google Verification + Role Check */}
          <div className="p-4 rounded-xl bg-[#FAF8F4] border border-stone-200 space-y-3">
            <div className="text-xs font-semibold text-[#23332C]">
              01. Verified Google Identity &amp; Role
            </div>

            {!googleUser ? (
              <button
                type="button"
                onClick={() => signInWithPopup(auth, googleProvider)}
                className="w-full px-4 py-2.5 bg-[#3E6F58] hover:bg-[#315946] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Sign In with Authorized Google Account
              </button>
            ) : opsRole ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#3E6F58] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>{OPS_ROLE_LABELS[opsRole]} Verified</span>
                  </div>
                  <div className="text-xs text-stone-600 truncate mt-0.5">{googleUser.email}</div>
                </div>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="text-xs font-semibold text-stone-600 hover:text-red-700 cursor-pointer"
                >
                  Switch
                </button>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-stone-700">
                <p className="text-red-700 font-semibold">
                  No active Staff, Vet, or Super Admin role assigned to {googleUser.email}.
                </p>
                <p>
                  Share your UID below with the Super Admin to receive an operational role
                  assignment:
                </p>
                <div className="font-mono text-[11px] bg-white border border-stone-300 rounded px-2.5 py-1.5 break-all select-all">
                  {googleUser.uid}
                </div>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="text-xs font-semibold text-[#3E6F58] hover:underline cursor-pointer"
                >
                  Sign out and switch account
                </button>
              </div>
            )}
          </div>

          {/* Step 2: Console Passcode */}
          {opsRole && (
            <form onSubmit={handlePasswordUnlock} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#23332C] mb-1">
                  02. {needsSetup ? 'Set Initial Console Passcode (8+ chars)' : 'Console Passcode'}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={needsSetup ? 'Create 8+ character passcode' : 'Enter passcode'}
                    required
                    className="w-full pl-3 pr-10 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 hover:text-[#23332C] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && <p className="text-xs text-red-700 font-semibold">{authError}</p>}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#23332C] hover:bg-[#1E352D] text-white text-sm font-semibold rounded-lg disabled:opacity-60 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                {authBusy
                  ? 'Verifying...'
                  : needsSetup
                    ? 'Claim Console & Unlock'
                    : 'Unlock Operations Console'}
              </button>
            </form>
          )}
        </div>
      </main>
    );
  }

  const filteredReports =
    reportFilter === 'all' ? reports : reports.filter((r) => r.status === reportFilter);
  const filteredAdoptions =
    adoptionFilter === 'all' ? adoptions : adoptions.filter((a) => a.status === adoptionFilter);

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#23332C]">
      {/* Operations Top Header */}
      <header className="sticky top-0 z-30 bg-[#FAF8F4]/95 backdrop-blur-md text-[#23332C] border-b border-[#E3E1DA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="font-display text-lg font-bold tracking-tight text-[#23332C]">
              Pawhaven
            </Link>
            <span className="text-[#9AA8A0]">/</span>
            <span className="text-xs sm:text-sm font-semibold text-[#3E6F58] truncate">
              {opsRole ? OPS_ROLE_LABELS[opsRole] : 'Operations'} Console
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {isStaffOrAdmin && (
              <button
                type="button"
                onClick={toggleSound}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  soundOn
                    ? 'bg-[#EEF5F0] border-[#B6D0BF] text-[#2E5945]'
                    : 'bg-white border-[#D4D2CA] text-[#54625B] hover:bg-[#F3F1EB]'
                }`}
              >
                {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{soundOn ? 'Alert Sound On' : 'Sound Off'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => syncPublicStats(reports, animals).then(() => showNotice('Public counters synced.'))}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#F3F1EB] border border-[#D4D2CA] text-[#23332C] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#3E6F58]" />
              <span>Sync Stats</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setBearerToken('');
                void signOut(auth);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#3E6F58] hover:bg-[#315946] text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Lock</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Role & Live Operations Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
          {isStaffOrAdmin && (
            <>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <div className="text-xs text-stone-500">New / Triage Queue</div>
                <div className="text-2xl font-semibold font-mono text-[#23332C] tabular-nums mt-1">
                  {reports.filter((r) => r.status === 'new' || r.status === 'verified').length}
                </div>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <div className="text-xs text-stone-500">Teams Dispatched</div>
                <div className="text-2xl font-semibold font-mono text-[#3E6F58] tabular-nums mt-1">
                  {reports.filter((r) => r.status === 'dispatched').length}
                </div>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <div className="text-xs text-stone-500">Pending Adoptions</div>
                <div className="text-2xl font-semibold font-mono text-[#23332C] tabular-nums mt-1">
                  {adoptions.filter((a) => a.status === 'pending' || a.status === 'screening').length}
                </div>
              </div>
            </>
          )}
          <div className="bg-white border border-stone-200 rounded-xl p-4">
            <div className="text-xs text-stone-500">Shelter &amp; Sanctuary</div>
            <div className="text-2xl font-semibold font-mono text-[#23332C] tabular-nums mt-1">
              {animals.length}
            </div>
          </div>
          <div className="bg-white border border-stone-200 rounded-xl p-4">
            <div className="text-xs text-stone-500">Active Role Scope</div>
            <div className="text-sm font-semibold text-[#3E6F58] mt-2">
              {opsRole ? OPS_ROLE_LABELS[opsRole] : 'Unassigned'}
            </div>
          </div>
        </div>

        {/* Role-Filtered Tab Navigation */}
        <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-3">
          {allowedTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-[#23332C] text-white'
                  : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* TAB 1: RESCUE DISPATCH */}
        {tab === 'reports' && isStaffOrAdmin && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'new', 'verified', 'dispatched', 'rescued', 'closed'] as const).map(
                  (f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setReportFilter(f)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                        reportFilter === f
                          ? 'bg-[#3E6F58] border-[#3E6F58] text-white'
                          : 'bg-white border-stone-300 text-stone-700'
                      }`}
                    >
                      {f === 'all' ? 'All Cases' : REPORT_STATUS_META[f].label}
                    </button>
                  ),
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  exportCsv(reports as unknown as Record<string, unknown>[], 'pawhaven-reports')
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-stone-300 rounded-md hover:bg-stone-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>

            {filteredReports.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-xl p-8 text-center text-sm text-stone-600">
                No rescue reports in this queue.
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredReports.map((r) => {
                  const action = NEXT_REPORT_ACTION[r.status];
                  const urgencyMeta = URGENCY_META[r.urgency] || URGENCY_META.Standard;
                  const statusMeta = REPORT_STATUS_META[r.status] || REPORT_STATUS_META.new;
                  return (
                    <div
                      key={r.id}
                      className="bg-white border border-stone-200 rounded-xl p-5 space-y-4 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-[#23332C] tabular-nums">
                              {r.code}
                            </span>
                            <span className={`px-2 py-0.5 rounded border font-semibold ${urgencyMeta.accent}`}>
                              {r.urgency}
                            </span>
                            <span className="font-semibold text-[#3E6F58]">{statusMeta.label}</span>
                            <span className="text-stone-500 tabular-nums">
                              {formatTimestamp(r.createdAt)}
                            </span>
                          </div>
                          <h3 className="text-base font-semibold text-[#23332C]">
                            {r.species} ({r.animalCount}) · Injured: {r.injured} · Threat:{' '}
                            {r.aggressiveOrThreat} · On-site: {r.stillThere}
                          </h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={googleMapsLink(r)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#FAF8F4] border border-stone-300 rounded-md hover:bg-stone-100"
                          >
                            <span>Open Google Maps</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          {action && (
                            <button
                              type="button"
                              onClick={() => handleAdvanceReport(r, action.next)}
                              className="px-3.5 py-1.5 text-xs font-semibold bg-[#3E6F58] hover:bg-[#315946] text-white rounded-md cursor-pointer"
                            >
                              {action.label}
                            </button>
                          )}
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteReport(r)}
                              aria-label={`Delete report ${r.code}`}
                              className="p-1.5 text-stone-500 hover:text-red-700 border border-stone-300 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid md:grid-cols-12 gap-4 text-xs sm:text-sm">
                        <div className="md:col-span-8 space-y-2">
                          <p className="text-stone-800 leading-relaxed">{r.description}</p>
                          <div className="text-xs text-stone-600 space-y-0.5">
                            <div>
                              <strong className="text-[#23332C]">Address:</strong> {r.address}
                              {r.barangay ? ` (${r.barangay})` : ''}
                            </div>
                            <div>
                              <strong className="text-[#23332C]">Reporter:</strong>{' '}
                              {r.reporterName || r.accountName || 'Field Reporter'} ·{' '}
                              <span className="font-mono">{r.contact}</span>
                            </div>
                          </div>

                          <div className="pt-2 flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={reportNotesDraft[r.id] ?? r.staffNotes ?? ''}
                              onChange={(e) =>
                                setReportNotesDraft((prev) => ({ ...prev, [r.id]: e.target.value }))
                              }
                              placeholder="Coordinator triage / dispatch notes (synced to public tracking summary)..."
                              className="flex-1 px-3 py-1.5 text-xs border border-stone-300 rounded-md"
                            />
                            <button
                              type="button"
                              onClick={() => handleAdvanceReport(r, r.status)}
                              className="px-3 py-1.5 text-xs font-semibold bg-stone-100 hover:bg-stone-200 border border-stone-300 rounded-md cursor-pointer"
                            >
                              Save Note
                            </button>
                          </div>
                        </div>

                        {r.photo && (
                          <div className="md:col-span-4">
                            <img
                              src={r.photo}
                              alt={`Sighting ${r.code}`}
                              className="w-full h-36 object-cover rounded-lg border border-stone-200"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: SHELTER, MEDICAL & SANCTUARY REGISTRY */}
        {tab === 'animals' && (
          <section className="space-y-6">
            {isStaffOrAdmin && (
              <div className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-[#23332C]">
                      Register Shelter Intake or Sanctuary Animal
                    </h2>
                    <p className="text-xs text-stone-600">
                      Track intake dates, rescue case codes, care stages, and baseline RA 9482
                      rabies vaccination compliance.
                    </p>
                  </div>
                  {animals.length === 0 && (
                    <button
                      type="button"
                      onClick={handleSeedStarterAnimals}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#23332C] text-white rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Load Starter Shelter &amp; Sanctuary Animals
                    </button>
                  )}
                </div>

                <form onSubmit={handleAddAnimal} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
                  <input
                    type="text"
                    required
                    value={animalName}
                    onChange={(e) => setAnimalName(e.target.value)}
                    placeholder="Animal Name *"
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                  <select
                    value={animalSpecies}
                    onChange={(e) => setAnimalSpecies(e.target.value)}
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                  >
                    <option value="Dog">Dog</option>
                    <option value="Cat">Cat</option>
                    <option value="Other">Other</option>
                  </select>
                  <input
                    type="text"
                    value={animalBreed}
                    onChange={(e) => setAnimalBreed(e.target.value)}
                    placeholder="Breed / Type (e.g. Aspin)"
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                  <input
                    type="text"
                    value={animalAge}
                    onChange={(e) => setAnimalAge(e.target.value)}
                    placeholder="Age (e.g. 8 months)"
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                  <select
                    value={animalSex}
                    onChange={(e) => setAnimalSex(e.target.value as 'Male' | 'Female')}
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                  <select
                    value={animalCareStage}
                    onChange={(e) => setAnimalCareStage(e.target.value as CareStage)}
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                  >
                    {Object.entries(CARE_STAGE_META).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={animalRescueCode}
                    onChange={(e) => setAnimalRescueCode(e.target.value)}
                    placeholder="Origin Report Code (RP-...)"
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm font-mono uppercase"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setAnimalPhotoFile(e.target.files?.[0] || null)}
                    className="px-2 py-1.5 border border-stone-300 rounded-lg bg-[#FAF8F4]"
                  />

                  <textarea
                    rows={2}
                    value={animalDesc}
                    onChange={(e) => setAnimalDesc(e.target.value)}
                    placeholder="Temperament, rescue story, and care summary..."
                    className="sm:col-span-2 px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                  <textarea
                    rows={2}
                    value={animalMedNotes}
                    onChange={(e) => setAnimalMedNotes(e.target.value)}
                    placeholder="Initial veterinary & medical notes..."
                    className="sm:col-span-2 px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />

                  <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-4 pt-1">
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={animalVaccinated}
                        onChange={(e) => setAnimalVaccinated(e.target.checked)}
                      />
                      Core Vaccinated
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={animalRabies}
                        onChange={(e) => setAnimalRabies(e.target.checked)}
                      />
                      Anti-Rabies (RA 9482)
                    </label>
                    <input
                      type="date"
                      value={animalRabiesDate}
                      onChange={(e) => setAnimalRabiesDate(e.target.value)}
                      className="px-2 py-1 border border-stone-300 rounded"
                    />
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={animalDewormed}
                        onChange={(e) => setAnimalDewormed(e.target.checked)}
                      />
                      Dewormed
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={animalSpayed}
                        onChange={(e) => setAnimalSpayed(e.target.checked)}
                      />
                      Spayed / Neutered
                    </label>
                    <select
                      value={animalQuarantine}
                      onChange={(e) => setAnimalQuarantine(e.target.value as QuarantineStatus)}
                      className="px-2 py-1 border border-stone-300 rounded bg-white"
                    >
                      <option value="cleared">Quarantine: Cleared</option>
                      <option value="quarantine">In Quarantine</option>
                      <option value="isolation">Medical Isolation</option>
                    </select>
                    <select
                      value={animalBiteHistory}
                      onChange={(e) => setAnimalBiteHistory(e.target.value as BiteHistoryStatus)}
                      className="px-2 py-1 border border-stone-300 rounded bg-white"
                    >
                      <option value="none">Bite History: None</option>
                      <option value="observed">Under Observation</option>
                      <option value="incident_logged">Incident Logged</option>
                    </select>
                    <button
                      type="submit"
                      disabled={savingAnimal}
                      className="ml-auto px-5 py-2 bg-[#3E6F58] hover:bg-[#315946] text-white font-semibold rounded-lg cursor-pointer"
                    >
                      {savingAnimal ? 'Saving...' : 'Add Animal Record'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-4">
              {animals.map((animal) => {
                const editingVet = editingVetAnimalId === animal.id && vetDraft;
                const stageMeta = CARE_STAGE_META[animal.careStage] || CARE_STAGE_META.intake;

                return (
                  <div
                    key={animal.id}
                    className="bg-white border border-stone-200 rounded-xl p-5 space-y-3 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-semibold text-[#23332C]">{animal.name}</h3>
                        <div className="text-xs text-stone-600">
                          {animal.species}
                          {animal.breedOrType ? ` · ${animal.breedOrType}` : ''} · {animal.age} ·{' '}
                          {animal.sex}
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 text-xs border rounded font-medium ${stageMeta.tone}`}>
                        {stageMeta.label}
                      </span>
                    </div>

                    {isStaffOrAdmin && (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-stone-500">Care Stage:</span>
                        <select
                          value={animal.careStage}
                          onChange={(e) =>
                            handleCareStageChange(animal, e.target.value as CareStage)
                          }
                          className="px-2.5 py-1 border border-stone-300 rounded-md bg-[#FAF8F4] font-medium"
                        >
                          {Object.entries(CARE_STAGE_META).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAnimal(animal)}
                            className="ml-auto text-xs text-red-700 hover:underline cursor-pointer"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    )}

                    {/* Medical / Vet Compliance Section */}
                    {editingVet ? (
                      <div className="p-3.5 rounded-lg bg-[#FAF8F4] border border-emerald-700/30 space-y-3 text-xs">
                        <div className="font-semibold text-[#3E6F58] flex items-center gap-1.5">
                          <Stethoscope className="w-4 h-4" />
                          Veterinary &amp; RA 9482 Compliance Update
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="inline-flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={vetDraft.vaccinated}
                              onChange={(e) =>
                                setVetDraft({ ...vetDraft, vaccinated: e.target.checked })
                              }
                            />
                            Core Vaccinated
                          </label>
                          <label className="inline-flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={vetDraft.rabiesVaccinated}
                              onChange={(e) =>
                                setVetDraft({ ...vetDraft, rabiesVaccinated: e.target.checked })
                              }
                            />
                            Anti-Rabies Current
                          </label>
                          <label className="inline-flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={vetDraft.dewormed}
                              onChange={(e) =>
                                setVetDraft({ ...vetDraft, dewormed: e.target.checked })
                              }
                            />
                            Dewormed
                          </label>
                          <label className="inline-flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={vetDraft.spayedNeutered}
                              onChange={(e) =>
                                setVetDraft({ ...vetDraft, spayedNeutered: e.target.checked })
                              }
                            />
                            Spayed / Neutered
                          </label>
                        </div>
                        <div className="grid sm:grid-cols-3 gap-2">
                          <input
                            type="date"
                            value={vetDraft.rabiesDate}
                            onChange={(e) =>
                              setVetDraft({ ...vetDraft, rabiesDate: e.target.value })
                            }
                            className="px-2 py-1 border border-stone-300 rounded bg-white"
                          />
                          <select
                            value={vetDraft.quarantineStatus}
                            onChange={(e) =>
                              setVetDraft({
                                ...vetDraft,
                                quarantineStatus: e.target.value as QuarantineStatus,
                              })
                            }
                            className="px-2 py-1 border border-stone-300 rounded bg-white"
                          >
                            <option value="cleared">Cleared</option>
                            <option value="quarantine">Quarantine</option>
                            <option value="isolation">Isolation</option>
                          </select>
                          <select
                            value={vetDraft.biteHistory}
                            onChange={(e) =>
                              setVetDraft({
                                ...vetDraft,
                                biteHistory: e.target.value as BiteHistoryStatus,
                              })
                            }
                            className="px-2 py-1 border border-stone-300 rounded bg-white"
                          >
                            <option value="none">Bite: None</option>
                            <option value="observed">Bite: Observed</option>
                            <option value="incident_logged">Incident Logged</option>
                          </select>
                        </div>
                        <textarea
                          rows={2}
                          value={vetDraft.medicalNotes}
                          onChange={(e) =>
                            setVetDraft({ ...vetDraft, medicalNotes: e.target.value })
                          }
                          placeholder="Clinical findings & vaccination remarks..."
                          className="w-full px-2.5 py-1.5 border border-stone-300 rounded bg-white"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingVetAnimalId(null);
                              setVetDraft(null);
                            }}
                            className="px-3 py-1 border border-stone-300 rounded bg-white cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveVetMedical(animal)}
                            className="px-3.5 py-1 bg-[#3E6F58] text-white font-semibold rounded cursor-pointer"
                          >
                            Save Medical Record
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-stone-700 bg-[#FAF8F4] border border-stone-200 rounded-lg p-3 space-y-1.5">
                        <div className="flex flex-wrap gap-x-4 gap-y-1">
                          <span>Core: {animal.vaccinated ? 'Yes' : 'No'}</span>
                          <span>
                            Rabies: {animal.rabiesVaccinated ? 'Yes' : 'No'}
                            {animal.rabiesDate ? ` (${animal.rabiesDate})` : ''}
                          </span>
                          <span>Dewormed: {animal.dewormed ? 'Yes' : 'No'}</span>
                          <span>Neutered: {animal.spayedNeutered ? 'Yes' : 'No'}</span>
                          <span className="capitalize">Quarantine: {animal.quarantineStatus}</span>
                          <span>Bite: {animal.biteHistory}</span>
                        </div>
                        {animal.medicalNotes && <p className="text-stone-600">{animal.medicalNotes}</p>}
                        <button
                          type="button"
                          onClick={() => openVetEditor(animal)}
                          className="inline-flex items-center gap-1 text-[#3E6F58] font-semibold hover:underline cursor-pointer pt-1"
                        >
                          <Stethoscope className="w-3.5 h-3.5" />
                          Update Veterinary &amp; Rabies Record
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 3: PERMANENT ADOPTION SCREENING */}
        {tab === 'adoptions' && isStaffOrAdmin && (
          <section className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'pending', 'screening', 'approved', 'rejected'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setAdoptionFilter(f)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                    adoptionFilter === f
                      ? 'bg-[#3E6F58] border-[#3E6F58] text-white'
                      : 'bg-white border-stone-300 text-stone-700'
                  }`}
                >
                  {f === 'all' ? 'All Applications' : ADOPTION_STATUS_META[f].label}
                </button>
              ))}
            </div>

            {filteredAdoptions.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-xl p-8 text-center text-sm text-stone-600">
                No permanent adoption applications in this view.
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredAdoptions.map((req) => {
                  const meta = ADOPTION_STATUS_META[req.status] || ADOPTION_STATUS_META.pending;
                  return (
                    <div
                      key={req.id}
                      className="bg-white border border-stone-200 rounded-xl p-5 space-y-3 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-bold tabular-nums">{req.code}</span>
                            <span className="font-semibold text-[#3E6F58]">{meta.label}</span>
                            <span className="text-stone-500 tabular-nums">
                              {formatTimestamp(req.createdAt)}
                            </span>
                          </div>
                          <h3 className="text-base font-semibold text-[#23332C] mt-1">
                            {req.applicantName} (Age {req.age}) → Permanent Adoption of{' '}
                            {req.animalName}
                          </h3>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {req.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateAdoption(req, 'screening')}
                              className="px-3.5 py-1.5 text-xs font-semibold bg-[#23332C] text-white rounded-md cursor-pointer"
                            >
                              Move to Home Screening
                            </button>
                          )}
                          {isSuperAdmin && (req.status === 'pending' || req.status === 'screening') && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleUpdateAdoption(req, 'approved')}
                                className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold bg-[#3E6F58] text-white rounded-md cursor-pointer"
                              >
                                <HeartHandshake className="w-3.5 h-3.5" />
                                Approve Permanent Adoption
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateAdoption(req, 'rejected')}
                                className="px-3.5 py-1.5 text-xs font-semibold bg-red-700 text-white rounded-md cursor-pointer"
                              >
                                Decline
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-3 gap-2 text-xs text-stone-700 bg-[#FAF8F4] border border-stone-200 rounded-lg p-3">
                        <div>
                          <strong>Contact:</strong> {req.contact} ({req.accountEmail})
                        </div>
                        <div>
                          <strong>Home:</strong> {req.housing} ({req.ownsOrRents}) · Yard:{' '}
                          {req.hasYard} · Size: {req.householdSize}
                        </div>
                        <div>
                          <strong>Care:</strong> {req.experience} · Alone: {req.hoursAlone} ·{' '}
                          {req.visitTime}
                        </div>
                      </div>

                      <p className="text-xs sm:text-sm text-stone-800">{req.reason}</p>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={adoptionNotesDraft[req.id] ?? req.reviewNotes ?? ''}
                          onChange={(e) =>
                            setAdoptionNotesDraft((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder="Screening & interview notes..."
                          className="flex-1 px-3 py-1.5 text-xs border border-stone-300 rounded-md"
                        />
                        {!isSuperAdmin && (
                          <span className="text-[11px] text-stone-500 self-center">
                            Final approval/rejection requires Super Admin sign-off.
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: SUPER ADMIN ROLE HIERARCHY */}
        {tab === 'roles' && isSuperAdmin && (
          <section className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#3E6F58]">
                <Users className="w-4 h-4" />
                <span>Assign Operational Role</span>
              </div>
              <form onSubmit={handleAssignRole} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Select Verified Google User</label>
                  <select
                    value={roleUid}
                    onChange={(e) => {
                      const picked = registeredUsers.find((u) => u.uid === e.target.value);
                      if (picked) {
                        setRoleUid(picked.uid);
                        setRoleEmail(picked.email);
                        setRoleDisplayName(picked.displayName);
                      } else {
                        setRoleUid(e.target.value);
                      }
                    }}
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg bg-white text-sm"
                  >
                    <option value="">-- Choose signed-in user or enter UID manually --</option>
                    {registeredUsers.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={roleUid}
                  onChange={(e) => setRoleUid(e.target.value)}
                  placeholder="Firebase User UID *"
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg font-mono"
                />
                <input
                  type="email"
                  required
                  value={roleEmail}
                  onChange={(e) => setRoleEmail(e.target.value)}
                  placeholder="Verified Google Email *"
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                />
                <input
                  type="text"
                  required
                  value={roleDisplayName}
                  onChange={(e) => setRoleDisplayName(e.target.value)}
                  placeholder="Display Name *"
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={roleValue}
                    onChange={(e) => setRoleValue(e.target.value as OpsRole)}
                    className="px-3 py-2 border border-stone-300 rounded-lg bg-white text-sm"
                  >
                    <option value="staff">Shelter Staff</option>
                    <option value="vet">Partner Veterinarian</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                  <input
                    type="text"
                    value={roleDepartment}
                    onChange={(e) => setRoleDepartment(e.target.value)}
                    placeholder="Department"
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                </div>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={roleActive}
                    onChange={(e) => setRoleActive(e.target.checked)}
                  />
                  Role Active Immediately
                </label>
                <button
                  type="submit"
                  disabled={savingRole}
                  className="w-full py-2.5 bg-[#3E6F58] hover:bg-[#315946] text-white text-xs sm:text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {savingRole ? 'Saving Role...' : 'Save Operational Role'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-5 space-y-3">
              <h2 className="text-lg font-semibold text-[#23332C]">Active Role Directory</h2>
              <div className="space-y-2">
                {SUPER_ADMIN_EMAILS.map((email) => (
                  <div
                    key={email}
                    className="p-3 rounded-lg bg-[#EEF5F0] border border-[#C9DDD0] text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 truncate">
                      <strong className="text-[#23332C]">Root Super Admin:</strong>{' '}
                      <span className="font-mono">{email}</span>
                    </div>
                    <span className="font-semibold text-[#3E6F58] shrink-0">Bootstrapped</span>
                  </div>
                ))}
              </div>

              {staffRoles.length === 0 ? (
                <p className="text-xs text-stone-600 py-4">
                  No additional staff or veterinarian accounts assigned yet.
                </p>
              ) : (
                <div className="divide-y divide-stone-100">
                  {staffRoles.map((item) => (
                    <div
                      key={item.uid}
                      className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#23332C] text-sm">
                          {item.displayName}{' '}
                          <span className="font-mono text-xs text-[#3E6F58]">
                            · {OPS_ROLE_LABELS[item.role]}
                          </span>
                        </div>
                        <div className="text-stone-600">
                          {item.email} · {item.department}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleRoleActive(item)}
                        className={`px-3 py-1 rounded border font-semibold cursor-pointer ${
                          item.active
                            ? 'bg-emerald-50 border-emerald-300 text-[#3E6F58]'
                            : 'bg-stone-100 border-stone-300 text-stone-600'
                        }`}
                      >
                        {item.active ? 'Active (Click to Suspend)' : 'Suspended (Activate)'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 5: RA 10173 PRIVACY & GOVERNANCE */}
        {tab === 'privacy' && isSuperAdmin && (
          <section className="space-y-3.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#23332C]">
              <FileCheck2 className="w-4 h-4 text-[#3E6F58]" />
              <span>RA 10173 Data Access, Correction &amp; Deletion Queue</span>
            </div>
            {privacyRequests.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-xl p-8 text-center text-sm text-stone-600">
                No privacy requests submitted.
              </div>
            ) : (
              privacyRequests.map((req) => (
                <div
                  key={req.id}
                  className="bg-white border border-stone-200 rounded-xl p-5 space-y-3 text-xs sm:text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono uppercase font-semibold text-[#3E6F58]">
                        {req.requestType}
                      </span>{' '}
                      · <strong>{req.requesterName}</strong> ({req.accountEmail})
                      {req.targetCode && (
                        <span className="font-mono text-stone-500 ml-2">{req.targetCode}</span>
                      )}
                    </div>
                    <span className="font-mono uppercase text-xs font-semibold">
                      {req.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-stone-700">{req.details}</p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={privacyNotesDraft[req.id] ?? req.resolutionNote ?? ''}
                      onChange={(e) =>
                        setPrivacyNotesDraft((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      placeholder="Resolution explanation logged for requester..."
                      className="flex-1 px-3 py-1.5 text-xs border border-stone-300 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() => handleResolvePrivacy(req, 'in_review')}
                      className="px-3 py-1.5 text-xs font-semibold border border-stone-300 rounded-md cursor-pointer"
                    >
                      In Review
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolvePrivacy(req, 'resolved')}
                      className="px-3.5 py-1.5 text-xs font-semibold bg-[#3E6F58] text-white rounded-md cursor-pointer"
                    >
                      Mark Resolved
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {/* TAB 6: IMMUTABLE AUDIT LOGS */}
        {tab === 'audit' && (
          <section className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm text-[#23332C]">
                <Activity className="w-4 h-4 text-[#3E6F58]" />
                <span>Immutable Operational Audit Trail</span>
              </div>
              <span className="text-xs text-stone-500 font-mono tabular-nums">
                {auditLogs.length} entries
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F4] border-b border-stone-200 text-stone-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                    <th className="px-4 py-2.5 font-semibold">Operator</th>
                    <th className="px-4 py-2.5 font-semibold">Role</th>
                    <th className="px-4 py-2.5 font-semibold">Target</th>
                    <th className="px-4 py-2.5 font-semibold">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-stone-50">
                      <td className="px-4 py-2.5 font-mono text-stone-500 tabular-nums whitespace-nowrap">
                        {formatTimestamp(log.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#23332C]">{log.actorEmail}</td>
                      <td className="px-4 py-2.5 font-mono text-[#3E6F58]">
                        {OPS_ROLE_LABELS[log.actorRole] || log.actorRole}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-stone-600">{log.targetId}</td>
                      <td className="px-4 py-2.5 text-stone-700">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {toast && (
        <div
          role="status"
          className="animate-sheet-in fixed bottom-5 right-5 z-50 bg-[#23332C] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl border border-emerald-700/60 flex items-center gap-2"
        >
          <Check className="w-4 h-4 text-emerald-300" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider, isBootstrappedSuperAdminEmail } from '@/lib/firebase';
import { ActiveAccount, OpsRole, StaffRoleRecord } from '@/lib/types';
import { makeEmergencyGuestId } from '@/lib/utils';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';

interface AccountContextValue {
  authReady: boolean;
  googleUser: User | null;
  opsRole: OpsRole | null;
  activeAccount: ActiveAccount | null;
  emergencyGuestId: string;
  trackedCodes: string[];
  accountModalOpen: boolean;
  setAccountModalOpen: (open: boolean) => void;
  signInWithGoogle: () => Promise<void>;
  signOutAccount: () => Promise<void>;
  addTrackedCode: (code: string) => void;
}

const AccountContext = createContext<AccountContextValue | null>(null);

const GUEST_ID_KEY = 'ph_emergency_guest_id_v1';

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [staffRoleDoc, setStaffRoleDoc] = useState<StaffRoleRecord | null>(null);
  const [emergencyGuestId, setEmergencyGuestId] = useState<string>('');
  const [trackedCodes, setTrackedCodes] = useState<string[]>([]);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  // Sync Google user profile into Firestore users/{uid}
  const syncGoogleProfile = async (user: User) => {
    const userRef = doc(db, 'users', user.uid);
    try {
      const snap = await getDoc(userRef);
      const profilePayload = {
        uid: user.uid,
        displayName: (user.displayName || user.email?.split('@')[0] || 'Pawhaven Member').slice(0, 80),
        email: (user.email || 'member@pawhaven.org').slice(0, 120),
        photoURL: (user.photoURL || '').slice(0, 500),
        role: 'member' as const,
      };
      if (!snap.exists()) {
        await setDoc(userRef, {
          ...profilePayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(userRef, {
          displayName: profilePayload.displayName,
          email: profilePayload.email,
          photoURL: profilePayload.photoURL,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  useEffect(() => {
    try {
      let existingGuest = localStorage.getItem(GUEST_ID_KEY) || '';
      if (!/^guest_[a-zA-Z0-9_.-]{1,120}$/.test(existingGuest)) {
        existingGuest = makeEmergencyGuestId('reporter');
        localStorage.setItem(GUEST_ID_KEY, existingGuest);
      }
      setEmergencyGuestId(existingGuest);
    } catch {
      setEmergencyGuestId(makeEmergencyGuestId('reporter'));
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      setGoogleUser(user);
      if (user && user.emailVerified) {
        try {
          await syncGoogleProfile(user);
        } catch {
          // Handled inside syncGoogleProfile
        }
      }
      setAuthReady(true);
    });

    return () => unsub();
  }, []);

  // Listen to staff_roles/{uid} in real time for verified Google users
  useEffect(() => {
    if (!googleUser || !googleUser.emailVerified) {
      setStaffRoleDoc(null);
      return;
    }

    const roleRef = doc(db, 'staff_roles', googleUser.uid);
    const unsub = onSnapshot(
      roleRef,
      (snap) => {
        if (snap.exists()) {
          setStaffRoleDoc(snap.data() as StaffRoleRecord);
        } else {
          setStaffRoleDoc(null);
        }
      },
      () => {
        setStaffRoleDoc(null);
      },
    );
    return () => unsub();
  }, [googleUser?.uid, googleUser?.emailVerified]);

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

  const activeAccount = useMemo<ActiveAccount | null>(() => {
    if (googleUser) {
      return {
        id: googleUser.uid,
        type: 'google',
        name: googleUser.displayName || googleUser.email?.split('@')[0] || 'Member',
        email: googleUser.email || '',
        photoURL: googleUser.photoURL || undefined,
        opsRole,
      };
    }
    return null;
  }, [googleUser, opsRole]);

  // Load account-isolated tracked codes whenever activeAccount changes
  useEffect(() => {
    const key = activeAccount ? `ph_tracked_${activeAccount.id}` : 'ph_tracked_guest';
    setTrackedCodes(readJson<string[]>(key, []));
  }, [activeAccount?.id]);

  const addTrackedCode = (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!/^(RP|AD)-[A-Z0-9]{6}$/.test(clean)) return;
    const storageKey = activeAccount ? `ph_tracked_${activeAccount.id}` : 'ph_tracked_guest';
    setTrackedCodes((prev) => {
      const next = [clean, ...prev.filter((c) => c !== clean)].slice(0, 25);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
    setAccountModalOpen(false);
  };

  const signOutAccount = async () => {
    if (auth.currentUser) {
      await signOut(auth);
    }
    setStaffRoleDoc(null);
  };

  const value: AccountContextValue = {
    authReady,
    googleUser,
    opsRole,
    activeAccount,
    emergencyGuestId,
    trackedCodes,
    accountModalOpen,
    setAccountModalOpen,
    signInWithGoogle,
    signOutAccount,
    addTrackedCode,
  };

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error('useAccount must be used inside AccountProvider');
  return ctx;
}

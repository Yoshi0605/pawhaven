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
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '@/lib/firebase';
import { ActiveAccount } from '@/lib/types';
import { makeDemoAccountId, validEmail } from '@/lib/utils';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';

interface DemoProfile {
  id: string;
  name: string;
  email: string;
}

interface AccountContextValue {
  authReady: boolean;
  googleUser: User | null;
  activeAccount: ActiveAccount | null;
  demoProfiles: DemoProfile[];
  trackedCodes: string[];
  accountModalOpen: boolean;
  setAccountModalOpen: (open: boolean) => void;
  signInWithGoogle: () => Promise<void>;
  signInWithDemo: (name: string, email: string) => Promise<void>;
  switchDemoProfile: (id: string) => Promise<void>;
  signOutAccount: () => Promise<void>;
  addTrackedCode: (code: string) => void;
}

const AccountContext = createContext<AccountContextValue | null>(null);

const DEMO_LIST_KEY = 'ph_demo_profiles_v2';
const ACTIVE_DEMO_KEY = 'ph_active_demo_v2';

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
  const [demoProfiles, setDemoProfiles] = useState<DemoProfile[]>([]);
  const [activeDemoId, setActiveDemoId] = useState<string>('');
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
    setDemoProfiles(readJson<DemoProfile[]>(DEMO_LIST_KEY, []));
    setActiveDemoId(localStorage.getItem(ACTIVE_DEMO_KEY) || '');

    const unsub = onAuthStateChanged(auth, async (user) => {
      setGoogleUser(user);
      if (user) {
        localStorage.removeItem(ACTIVE_DEMO_KEY);
        setActiveDemoId('');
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

  const activeAccount = useMemo<ActiveAccount | null>(() => {
    if (googleUser) {
      return {
        id: googleUser.uid,
        type: 'google',
        name: googleUser.displayName || googleUser.email?.split('@')[0] || 'Member',
        email: googleUser.email || '',
        photoURL: googleUser.photoURL || undefined,
      };
    }
    if (activeDemoId) {
      const found = demoProfiles.find((p) => p.id === activeDemoId);
      if (found) {
        return {
          id: found.id,
          type: 'demo',
          name: found.name,
          email: found.email,
        };
      }
    }
    return null;
  }, [googleUser, activeDemoId, demoProfiles]);

  // Load account-isolated tracked codes whenever activeAccount changes
  useEffect(() => {
    if (!activeAccount) {
      setTrackedCodes(readJson<string[]>('ph_tracked_guest', []));
      return;
    }
    setTrackedCodes(readJson<string[]>(`ph_tracked_${activeAccount.id}`, []));
  }, [activeAccount?.id]);

  const addTrackedCode = (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!/^(RP|AD)-[A-Z0-9]{6}$/.test(clean)) return;
    const storageKey = activeAccount ? `ph_tracked_${activeAccount.id}` : 'ph_tracked_guest';
    setTrackedCodes((prev) => {
      const next = [clean, ...prev.filter((c) => c !== clean)].slice(0, 20);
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

  const signInWithDemo = async (name: string, email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim() || cleanEmail.split('@')[0] || 'Guest User';
    if (!validEmail(cleanEmail)) {
      throw new Error('Enter a valid email address for the test profile.');
    }
    if (auth.currentUser) {
      await signOut(auth);
    }
    const id = makeDemoAccountId(cleanEmail);
    const nextProfile: DemoProfile = {
      id,
      name: cleanName.slice(0, 80),
      email: cleanEmail.slice(0, 120),
    };
    const nextList = [nextProfile, ...demoProfiles.filter((p) => p.id !== id)].slice(0, 8);
    setDemoProfiles(nextList);
    setActiveDemoId(id);
    try {
      localStorage.setItem(DEMO_LIST_KEY, JSON.stringify(nextList));
      localStorage.setItem(ACTIVE_DEMO_KEY, id);
    } catch {
      // ignore
    }
    setAccountModalOpen(false);
  };

  const switchDemoProfile = async (id: string) => {
    if (auth.currentUser) {
      await signOut(auth);
    }
    setActiveDemoId(id);
    try {
      localStorage.setItem(ACTIVE_DEMO_KEY, id);
    } catch {
      // ignore
    }
    setAccountModalOpen(false);
  };

  const signOutAccount = async () => {
    if (auth.currentUser) {
      await signOut(auth);
    }
    setActiveDemoId('');
    try {
      localStorage.removeItem(ACTIVE_DEMO_KEY);
    } catch {
      // ignore
    }
  };

  const value: AccountContextValue = {
    authReady,
    googleUser,
    activeAccount,
    demoProfiles,
    trackedCodes,
    accountModalOpen,
    setAccountModalOpen,
    signInWithGoogle,
    signInWithDemo,
    switchDemoProfile,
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

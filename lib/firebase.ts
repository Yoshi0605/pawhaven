'use client';

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { AuditTargetType, OpsRole } from './types';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Always pass the provisioned firestoreDatabaseId explicitly
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const SUPER_ADMIN_EMAILS = [
  'houtarouoreki521@gmail.com',
  'jhonrouvickatienza@gmail.com',
] as const;

export const SUPER_ADMIN_EMAIL = SUPER_ADMIN_EMAILS[0];

export function isBootstrappedSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return SUPER_ADMIN_EMAILS.some((adminEmail) => adminEmail.toLowerCase() === clean);
}

export async function writeAuditLog(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: OpsRole;
  action: string;
  targetType: AuditTargetType;
  targetId: string;
  summary: string;
}): Promise<void> {
  await addDoc(collection(db, 'audit_logs'), {
    actorUid: params.actorUid,
    actorEmail: params.actorEmail.slice(0, 120),
    actorRole: params.actorRole,
    action: params.action.slice(0, 80),
    targetType: params.targetType,
    targetId: params.targetId.slice(0, 128),
    summary: params.summary.slice(0, 300),
    createdAt: serverTimestamp(),
  });
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firestore is offline. Please verify your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  testConnection();
}

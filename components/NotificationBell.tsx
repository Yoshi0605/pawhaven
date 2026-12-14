'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { Bell, Check, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { AdoptionRecord, ReportRecord, TrackingEntry } from '@/lib/types';
import { formatTimestamp } from '@/lib/utils';
import { useAccount } from './AccountProvider';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';

interface NotificationItem {
  code: string;
  kind: 'Rescue Report' | 'Adoption';
  label: string;
  status: string;
  updatedAt: unknown;
}

const STATUS_TEXT: Record<string, string> = {
  new: 'Report received and awaiting staff review',
  dispatched: 'Rescue team dispatched to location',
  rescued: 'Animal rescued safely by shelter team',
  closed: 'Rescue case closed',
  pending: 'Application under staff review',
  approved: 'Adoption application approved',
  rejected: 'Adoption application not approved',
};

const STATUS_DOT: Record<string, string> = {
  new: 'bg-amber-500',
  dispatched: 'bg-emerald-600',
  rescued: 'bg-emerald-700',
  closed: 'bg-stone-400',
  pending: 'bg-amber-500',
  approved: 'bg-emerald-700',
  rejected: 'bg-red-500',
};

function readSeenMap(storageKey: string): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem(storageKey) || '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

export default function NotificationBell() {
  const { authReady, activeAccount, trackedCodes, addTrackedCode, setAccountModalOpen } = useAccount();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [seenMap, setSeenMap] = useState<Record<string, string>>({});
  const [open, setOpen] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [popup, setPopup] = useState<NotificationItem | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);
  const prevStatusRef = useRef<Record<string, string>>({});
  const popupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const seenStorageKey = activeAccount ? `ph_seen_${activeAccount.id}` : 'ph_seen_guest';

  // Load seen map when account switches
  useEffect(() => {
    setSeenMap(readSeenMap(seenStorageKey));
    initializedRef.current = false;
    prevStatusRef.current = {};
  }, [seenStorageKey]);

  // Clear popup timer on unmount
  useEffect(() => {
    return () => {
      if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
    };
  }, []);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Subscribe to real-time updates for Google users
  useEffect(() => {
    if (!authReady || activeAccount?.type !== 'google') return;

    const uid = activeAccount.id;
    let reportDocs: ReportRecord[] = [];
    let adoptionDocs: AdoptionRecord[] = [];
    let reportsReady = false;
    let adoptionsReady = false;

    const syncItems = () => {
      if (!reportsReady || !adoptionsReady) return;
      const merged: NotificationItem[] = [
        ...reportDocs.map((r) => ({
          code: r.code,
          kind: 'Rescue Report' as const,
          label: `${r.species} · ${r.urgency}`,
          status: r.status,
          updatedAt: r.updatedAt || r.createdAt,
        })),
        ...adoptionDocs.map((a) => ({
          code: a.code,
          kind: 'Adoption' as const,
          label: `Adopt ${a.animalName}`,
          status: a.status,
          updatedAt: a.updatedAt || a.createdAt,
        })),
      ];
      if (!initializedRef.current) {
        const initial: Record<string, string> = {};
        merged.forEach((i) => {
          initial[i.code] = i.status;
        });
        prevStatusRef.current = initial;
        initializedRef.current = true;
      }
      setItems(merged);
    };

    const qReports = query(
      collection(db, 'reports'),
      where('accountId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20),
    );
    const unsubReports = onSnapshot(
      qReports,
      (snap) => {
        reportDocs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReportRecord, 'id'>) }));
        reportsReady = true;
        syncItems();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reports'),
    );

    const qAdoptions = query(
      collection(db, 'adoption_requests'),
      where('accountId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20),
    );
    const unsubAdoptions = onSnapshot(
      qAdoptions,
      (snap) => {
        adoptionDocs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdoptionRecord, 'id'>) }));
        adoptionsReady = true;
        syncItems();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'adoption_requests'),
    );

    return () => {
      unsubReports();
      unsubAdoptions();
    };
  }, [authReady, activeAccount?.id, activeAccount?.type]);

  // Subscribe to zero-PII tracking/{code} docs for Demo / Guest accounts
  useEffect(() => {
    if (!authReady || activeAccount?.type === 'google') return;
    if (trackedCodes.length === 0) {
      setItems([]);
      initializedRef.current = true;
      return;
    }

    const activeCodes = trackedCodes.slice(0, 12);
    const trackingStore: Record<string, TrackingEntry> = {};
    const resolvedSet = new Set<string>();

    const unsubs = activeCodes.map((code) =>
      onSnapshot(
        doc(db, 'tracking', code),
        (snap) => {
          resolvedSet.add(code);
          if (snap.exists()) {
            trackingStore[code] = snap.data() as TrackingEntry;
          }
          if (resolvedSet.size < activeCodes.length && !initializedRef.current) {
            return;
          }
          const next = activeCodes
            .map((c) => trackingStore[c])
            .filter((t): t is TrackingEntry => Boolean(t))
            .map((t) => ({
              code: t.code,
              kind: (t.kind === 'report' ? 'Rescue Report' : 'Adoption') as NotificationItem['kind'],
              label: t.label,
              status: t.status,
              updatedAt: t.updatedAt || t.createdAt,
            }));
          if (!initializedRef.current) {
            const initial: Record<string, string> = {};
            next.forEach((i) => {
              initial[i.code] = i.status;
            });
            prevStatusRef.current = initial;
            initializedRef.current = true;
          }
          setItems(next);
        },
        (err) => handleFirestoreError(err, OperationType.GET, `tracking/${code}`),
      ),
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, activeAccount?.type, trackedCodes.join(',')]);

  // Trigger a short toast pop-up when a new item or status change arrives live
  useEffect(() => {
    if (!initializedRef.current || items.length === 0) return;

    for (const item of items) {
      const prevStatus = prevStatusRef.current[item.code];
      if (prevStatus !== item.status) {
        prevStatusRef.current[item.code] = item.status;
        setPopup(item);
        if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
        popupTimerRef.current = setTimeout(() => setPopup(null), 5500);
        break;
      }
    }
  }, [items]);

  const unreadItems = items.filter((item) => seenMap[item.code] !== item.status);
  const unreadCount = unreadItems.length;

  const markAllRead = () => {
    const next: Record<string, string> = { ...seenMap };
    items.forEach((item) => {
      next[item.code] = item.status;
    });
    setSeenMap(next);
    try {
      localStorage.setItem(seenStorageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && unreadCount > 0) {
      markAllRead();
    }
  };

  const handleAddCode = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.trim().toUpperCase();
    if (!/^(RP|AD)-[A-Z0-9]{6}$/.test(clean)) return;
    addTrackedCode(clean);
    setCodeInput('');
  };

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={handleToggle}
          aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
          className="relative p-2 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-700 text-white text-[10px] font-bold tabular-nums flex items-center justify-center ring-2 ring-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div
            role="dialog"
            aria-label="Case notifications"
            className="animate-sheet-in absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-stone-200 rounded-xl shadow-xl z-50 overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-stone-900">Notifications</div>
                <div className="text-[11px] text-stone-500">
                  {activeAccount ? activeAccount.name : 'Guest Session'}
                </div>
              </div>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Mark read
                </button>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-stone-100">
              {items.length === 0 ? (
                <div className="p-6 text-center text-xs text-stone-500 space-y-2">
                  <p>No status notifications yet.</p>
                  <p>
                    Updates on your rescue reports or adoption applications will appear here automatically.
                  </p>
                  {!activeAccount && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setAccountModalOpen(true);
                      }}
                      className="mt-1 text-emerald-700 font-semibold hover:underline cursor-pointer"
                    >
                      Sign in to sync your updates
                    </button>
                  )}
                </div>
              ) : (
                items.map((item) => {
                  const isUnread = seenMap[item.code] !== item.status;
                  return (
                    <div
                      key={item.code}
                      className={`px-4 py-3 text-xs transition-colors ${isUnread ? 'bg-emerald-50/60' : 'bg-white'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-stone-900">{item.code}</span>
                        <span className="text-[11px] text-stone-400 tabular-nums">
                          {formatTimestamp(item.updatedAt)}
                        </span>
                      </div>
                      <div className="text-stone-700 font-medium mt-0.5">
                        {item.kind} · {item.label}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-stone-600">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[item.status] || 'bg-stone-400'}`} />
                        <span>{STATUS_TEXT[item.status] || item.status}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleAddCode} className="p-3 border-t border-stone-100 bg-stone-50 flex gap-2">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Follow code (e.g. RP-A1B2C3)"
                aria-label="Follow tracking code"
                className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-white border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600 uppercase"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium bg-stone-900 hover:bg-stone-800 text-white rounded-md cursor-pointer"
              >
                Follow
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Short live pop-up when a notification arrives or updates */}
      {popup && (
        <div
          role="status"
          aria-live="polite"
          className="animate-sheet-in fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)] bg-stone-900 text-white rounded-xl shadow-2xl border border-stone-800 p-4 flex items-start gap-3"
        >
          <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${STATUS_DOT[popup.status] || 'bg-emerald-400'}`} />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-emerald-300">
              {popup.kind} Update · <span className="font-mono">{popup.code}</span>
            </div>
            <div className="text-sm font-medium text-white mt-0.5 truncate">{popup.label}</div>
            <div className="text-xs text-stone-300 mt-0.5">
              {STATUS_TEXT[popup.status] || popup.status}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPopup(null)}
            aria-label="Dismiss notification"
            className="p-1 text-stone-400 hover:text-white rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}

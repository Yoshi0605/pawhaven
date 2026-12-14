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
import { useLanguage } from './LanguageProvider';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';

interface NotificationItem {
  code: string;
  kind: 'report' | 'adoption';
  label: string;
  status: string;
  updatedAt: unknown;
}

const STATUS_DOT: Record<string, string> = {
  new: 'bg-amber-500',
  dispatched: 'bg-violet-600',
  rescued: 'bg-emerald-600',
  closed: 'bg-zinc-500',
  pending: 'bg-amber-500',
  approved: 'bg-emerald-600',
  rejected: 'bg-red-600',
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
  const { lang } = useLanguage();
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

  const statusText = (status: string) => {
    if (lang === 'fil') {
      const map: Record<string, string> = {
        new: 'Natanggap na ang ulat at hinihintay ang pagsusuri ng staff',
        dispatched: 'Papunta na ang rescue team sa lokasyon',
        rescued: 'Ligtas nang na-rescue ang hayop ng team',
        closed: 'Sarado na ang kasong ito',
        pending: 'Sinusuri pa ng staff ang aplikasyon',
        approved: 'Aprubado ang aplikasyon',
        rejected: 'Hindi naaprubahan ang aplikasyon',
      };
      return map[status] || status;
    }
    const map: Record<string, string> = {
      new: 'Report received. Staff will review it soon.',
      dispatched: 'Rescue team is on the way to the pinned site.',
      rescued: 'Animal has been safely assisted by the team.',
      closed: 'Report case closed.',
      pending: 'Application under staff review.',
      approved: 'Application approved.',
      rejected: 'Application not approved.',
    };
    return map[status] || status;
  };

  useEffect(() => {
    setSeenMap(readSeenMap(seenStorageKey));
    initializedRef.current = false;
    prevStatusRef.current = {};
  }, [seenStorageKey]);

  useEffect(() => {
    return () => {
      if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
    };
  }, []);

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

  // Real-time updates for signed-in Google users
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
          kind: 'report' as const,
          label: `${r.species} · ${r.urgency}`,
          status: r.status,
          updatedAt: r.updatedAt || r.createdAt,
        })),
        ...adoptionDocs.map((a) => ({
          code: a.code,
          kind: 'adoption' as const,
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

  // Zero-PII tracking/{code} docs for Demo / Guest accounts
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
              kind: t.kind,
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

  // Live toast popup on new report or status update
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
          className="relative p-2 text-violet-100 hover:text-white hover:bg-violet-900/70 rounded-lg transition-colors cursor-pointer"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-stone-950 text-[10px] font-bold tabular-nums flex items-center justify-center ring-2 ring-[#22133B]">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div
            role="dialog"
            aria-label="Case notifications"
            className="animate-sheet-in absolute right-0 mt-2 w-80 sm:w-96 bg-white text-zinc-900 border border-violet-200 rounded-xl shadow-2xl z-50 overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-violet-100 flex items-center justify-between gap-2 bg-[#FAF8FD]">
              <div>
                <div className="text-sm font-bold text-zinc-900">
                  {lang === 'fil' ? 'Mga Abiso' : 'Notifications'}
                </div>
                <div className="text-xs text-zinc-700">
                  {activeAccount ? activeAccount.name : lang === 'fil' ? 'Sesyon ng Bisita' : 'Guest Session'}
                </div>
              </div>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-violet-800 hover:text-violet-950 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  {lang === 'fil' ? 'Markahang nabasa' : 'Mark read'}
                </button>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-violet-100">
              {items.length === 0 ? (
                <div className="p-6 text-center text-sm text-zinc-700 space-y-2.5">
                  <p className="font-semibold text-zinc-900">
                    {lang === 'fil'
                      ? 'Wala pang update. Aabisuhan ka namin kapag nasuri na ng staff ang iyong ulat.'
                      : "No updates yet. We'll notify you when staff reviews your report."}
                  </p>
                  {!activeAccount && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setAccountModalOpen(true);
                      }}
                      className="text-xs font-bold text-violet-800 hover:underline cursor-pointer"
                    >
                      {lang === 'fil' ? 'Mag-sign in para ma-sync ang mga update' : 'Sign in to sync your updates'}
                    </button>
                  )}
                </div>
              ) : (
                items.map((item) => {
                  const isUnread = seenMap[item.code] !== item.status;
                  return (
                    <div
                      key={item.code}
                      className={`px-4 py-3 text-xs transition-colors ${isUnread ? 'bg-violet-50' : 'bg-white'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-zinc-900">{item.code}</span>
                        <span className="text-[11px] text-zinc-700 tabular-nums">
                          {formatTimestamp(item.updatedAt)}
                        </span>
                      </div>
                      <div className="text-zinc-800 font-semibold mt-0.5">
                        {(item.kind === 'report'
                          ? lang === 'fil'
                            ? 'Ulat sa Hayop'
                            : 'Rescue Report'
                          : lang === 'fil'
                            ? 'Aplikasyon'
                            : 'Adoption')}{' '}
                        · {item.label}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-zinc-700">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[item.status] || 'bg-zinc-500'}`} />
                        <span>{statusText(item.status)}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleAddCode} className="p-3 border-t border-violet-100 bg-[#F6F3FA] flex gap-2">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder={lang === 'fil' ? 'Sundan ang code (RP-A1B2C3)' : 'Follow code (e.g. RP-A1B2C3)'}
                aria-label="Follow tracking code"
                className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-white border border-zinc-400 text-zinc-900 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-700 uppercase"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-semibold bg-violet-800 hover:bg-violet-900 text-white rounded-md transition-colors cursor-pointer"
              >
                {lang === 'fil' ? 'Sundan' : 'Follow'}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Live short pop-up toast */}
      {popup && (
        <div
          role="status"
          aria-live="polite"
          className="animate-sheet-in fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)] bg-[#1E1035] text-white rounded-xl shadow-2xl border border-violet-500/50 p-4 flex items-start gap-3"
        >
          <span className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${STATUS_DOT[popup.status] || 'bg-amber-400'}`} />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-amber-300">
              {popup.kind === 'report'
                ? lang === 'fil'
                  ? 'Update sa Ulat'
                  : 'Report Update'
                : lang === 'fil'
                  ? 'Update sa Aplikasyon'
                  : 'Application Update'}{' '}
              · <span className="font-mono">{popup.code}</span>
            </div>
            <div className="text-sm font-semibold text-white mt-0.5 truncate">{popup.label}</div>
            <div className="text-xs text-stone-200 mt-0.5">{statusText(popup.status)}</div>
          </div>
          <button
            type="button"
            onClick={() => setPopup(null)}
            aria-label="Dismiss notification"
            className="p-1 text-stone-300 hover:text-white rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}

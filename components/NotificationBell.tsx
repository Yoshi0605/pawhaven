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
import { ArrowRight, Bell, Check, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { AdoptionRecord, ReportRecord, TrackingEntry } from '@/lib/types';
import {
  ADOPTION_STATUS_META,
  formatTimestamp,
  REPORT_STATUS_META,
} from '@/lib/utils';
import { useAccount } from './AccountProvider';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';

interface NotificationItem {
  code: string;
  kind: 'report' | 'adoption';
  label: string;
  status: string;
  summaryNote?: string;
  updatedAt: unknown;
}

function readSeenMap(storageKey: string): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem(storageKey) || '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

export function triggerTrackLookup(code: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('pawhaven-track-code', { detail: code }));
  const el = document.getElementById('track');
  if (el) {
    el.scrollIntoView({ behavior: 'smooth' });
  }
}

export default function NotificationBell() {
  const { authReady, activeAccount, trackedCodes, addTrackedCode, setAccountModalOpen } =
    useAccount();
  const [accountItems, setAccountItems] = useState<NotificationItem[]>([]);
  const [trackedItems, setTrackedItems] = useState<NotificationItem[]>([]);
  const [seenMap, setSeenMap] = useState<Record<string, string>>({});
  const [open, setOpen] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [popup, setPopup] = useState<NotificationItem | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);
  const prevStatusRef = useRef<Record<string, string>>({});
  const popupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const seenStorageKey = activeAccount ? `ph_seen_${activeAccount.id}` : 'ph_seen_guest';

  // Merge account items + any manually tracked codes without duplicates
  const items = React.useMemo(() => {
    const byCode: Record<string, NotificationItem> = {};
    for (const item of trackedItems) {
      byCode[item.code] = item;
    }
    for (const item of accountItems) {
      byCode[item.code] = item;
    }
    return Object.values(byCode);
  }, [accountItems, trackedItems]);

  const statusMeta = (item: NotificationItem) => {
    if (item.kind === 'report') {
      const meta = REPORT_STATUS_META[item.status as keyof typeof REPORT_STATUS_META];
      return meta || { label: item.status, description: item.summaryNote || '', dot: 'bg-stone-500' };
    }
    const meta = ADOPTION_STATUS_META[item.status as keyof typeof ADOPTION_STATUS_META];
    return meta || { label: item.status, description: item.summaryNote || '', dot: 'bg-stone-500' };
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

  // Real-time updates for verified signed-in Google accounts across all devices
  useEffect(() => {
    if (!authReady || activeAccount?.type !== 'google') {
      setAccountItems([]);
      return;
    }

    const uid = activeAccount.id;
    let reportDocs: ReportRecord[] = [];
    let adoptionDocs: AdoptionRecord[] = [];
    let reportsReady = false;
    let adoptionsReady = false;

    const syncAccountItems = () => {
      if (!reportsReady || !adoptionsReady) return;
      const merged: NotificationItem[] = [
        ...reportDocs.map((r) => ({
          code: r.code,
          kind: 'report' as const,
          label: `${r.species} · ${r.urgency}`,
          status: r.status,
          summaryNote: r.staffNotes,
          updatedAt: r.updatedAt || r.createdAt,
        })),
        ...adoptionDocs.map((a) => ({
          code: a.code,
          kind: 'adoption' as const,
          label: `Adopt ${a.animalName}`,
          status: a.status,
          summaryNote: a.reviewNotes,
          updatedAt: a.updatedAt || a.createdAt,
        })),
      ];
      if (!initializedRef.current) {
        const initial: Record<string, string> = {};
        merged.forEach((i) => {
          initial[i.code] = i.status;
        });
        prevStatusRef.current = { ...prevStatusRef.current, ...initial };
        initializedRef.current = true;
      }
      setAccountItems(merged);
    };

    const qReports = query(
      collection(db, 'reports'),
      where('accountId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25),
    );
    const unsubReports = onSnapshot(
      qReports,
      (snap) => {
        reportDocs = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ReportRecord, 'id'>),
        }));
        reportsReady = true;
        syncAccountItems();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reports'),
    );

    const qAdoptions = query(
      collection(db, 'adoption_requests'),
      where('accountId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25),
    );
    const unsubAdoptions = onSnapshot(
      qAdoptions,
      (snap) => {
        adoptionDocs = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AdoptionRecord, 'id'>),
        }));
        adoptionsReady = true;
        syncAccountItems();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'adoption_requests'),
    );

    return () => {
      unsubReports();
      unsubAdoptions();
    };
  }, [authReady, activeAccount?.id, activeAccount?.type]);

  // Zero-PII tracking/{code} live subscriptions for followed & emergency guest codes
  useEffect(() => {
    if (!authReady) return;
    if (trackedCodes.length === 0) {
      setTrackedItems([]);
      if (activeAccount?.type !== 'google') {
        initializedRef.current = true;
      }
      return;
    }

    const activeCodes = trackedCodes.slice(0, 15);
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
          const next: NotificationItem[] = activeCodes
            .map((c) => trackingStore[c])
            .filter((t): t is TrackingEntry => Boolean(t))
            .map((t) => ({
              code: t.code,
              kind: t.kind,
              label: t.label,
              status: t.status,
              summaryNote: t.summaryNote,
              updatedAt: t.updatedAt || t.createdAt,
            }));

          if (!initializedRef.current && activeAccount?.type !== 'google') {
            const initial: Record<string, string> = {};
            next.forEach((i) => {
              initial[i.code] = i.status;
            });
            prevStatusRef.current = initial;
            initializedRef.current = true;
          }
          setTrackedItems(next);
        },
        (err) => handleFirestoreError(err, OperationType.GET, `tracking/${code}`),
      ),
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, activeAccount?.type, trackedCodes.join(',')]);

  // Live toast popup on new submission or status transition across devices
  useEffect(() => {
    if (!initializedRef.current || items.length === 0) return;

    for (const item of items) {
      const prevStatus = prevStatusRef.current[item.code];
      if (prevStatus !== item.status) {
        prevStatusRef.current[item.code] = item.status;
        setPopup(item);
        if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
        popupTimerRef.current = setTimeout(() => setPopup(null), 6000);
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
    if (!/^(RP|AD)-[A-Z0-9]{6}$/.test(clean)) {
      setCodeError('Enter a valid RP-XXXXXX or AD-XXXXXX tracking code.');
      return;
    }
    setCodeError('');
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
          className="relative p-2 text-[#54625B] hover:text-[#23332C] hover:bg-[#EEF3EE] rounded-lg transition-colors cursor-pointer"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[19px] h-[19px] px-1 rounded-full bg-[#B6724C] text-white text-[10px] font-bold tabular-nums flex items-center justify-center ring-2 ring-[#FAF8F4]">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div
            role="dialog"
            aria-label="Live Case Notifications"
            className="animate-sheet-in absolute right-0 mt-2 w-80 sm:w-96 bg-white text-[#23332C] border border-[#E3E1DA] rounded-xl shadow-xl z-50 overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[#E3E1DA] flex items-center justify-between gap-2 bg-[#FAF8F4]">
              <div>
                <div className="text-sm font-semibold text-[#23332C]">Live Case Notifications</div>
                <div className="text-xs text-[#54625B]">
                  {activeAccount
                    ? `${activeAccount.name} · Synced across devices`
                    : 'Emergency Browser Session'}
                </div>
              </div>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#3E6F58] hover:underline cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Mark read
                </button>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-stone-100">
              {items.length === 0 ? (
                <div className="p-6 text-center text-sm text-[#54625B] space-y-2.5">
                  <p className="font-medium text-[#23332C]">
                    No active cases yet. Status changes appear here automatically as rescue and
                    adoption teams update your case.
                  </p>
                  {!activeAccount && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setAccountModalOpen(true);
                      }}
                      className="text-xs font-semibold text-[#3E6F58] hover:underline cursor-pointer"
                    >
                      Sign in with Google to sync cases across devices
                    </button>
                  )}
                </div>
              ) : (
                items.map((item) => {
                  const isUnread = seenMap[item.code] !== item.status;
                  const meta = statusMeta(item);
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        triggerTrackLookup(item.code);
                      }}
                      className={`w-full text-left px-4 py-3 text-xs transition-colors hover:bg-[#FAF8F4] cursor-pointer ${
                        isUnread ? 'bg-[#EEF5F0]/70' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[#23332C] tabular-nums">
                          {item.code}
                        </span>
                        <span className="text-[11px] text-[#64716B] tabular-nums">
                          {formatTimestamp(item.updatedAt)}
                        </span>
                      </div>
                      <div className="text-[#23332C] font-medium mt-0.5">
                        {item.kind === 'report' ? 'Rescue Case' : 'Adoption Screening'} ·{' '}
                        {item.label}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[#54625B]">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
                        <span>
                          <strong className="text-[#23332C]">{meta.label}:</strong>{' '}
                          {item.summaryNote || meta.description}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <form
              onSubmit={handleAddCode}
              className="p-3 border-t border-[#E3E1DA] bg-[#FAF8F4] space-y-1.5"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Follow code (e.g. RP-A1B2C3)"
                  aria-label="Follow tracking code"
                  className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-white border border-[#D4D2CA] text-[#23332C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#3E6F58] uppercase"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold bg-[#3E6F58] hover:bg-[#315946] text-white rounded-md transition-colors cursor-pointer"
                >
                  Follow
                </button>
              </div>
              {codeError && <p className="text-[11px] text-[#923B3B] font-medium">{codeError}</p>}
            </form>
          </div>
        )}
      </div>

      {/* Live non-blocking status toast */}
      {popup && (
        <div
          role="status"
          aria-live="polite"
          className="animate-sheet-in fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)] bg-[#23332C] text-white rounded-xl shadow-xl border border-[#3E6F58]/60 p-4 flex items-start gap-3"
        >
          <span
            className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${statusMeta(popup).dot}`}
          />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-[#B4D1BF]">
              {popup.kind === 'report' ? 'Rescue Status Update' : 'Adoption Screening Update'} ·{' '}
              <span className="font-mono">{popup.code}</span>
            </div>
            <div className="text-sm font-semibold text-white mt-0.5 truncate">{popup.label}</div>
            <div className="text-xs text-stone-200 mt-0.5">
              {statusMeta(popup).label}: {popup.summaryNote || statusMeta(popup).description}
            </div>
            <button
              type="button"
              onClick={() => {
                const target = popup.code;
                setPopup(null);
                triggerTrackLookup(target);
              }}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#E8C5A8] hover:text-white cursor-pointer"
            >
              <span>Inspect live timeline</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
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

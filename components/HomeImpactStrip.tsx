'use client';

import { useEffect, useState } from 'react';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { PublicStats } from '@/lib/types';

export default function HomeImpactStrip() {
  const [stats, setStats] = useState<PublicStats>({
    rescuedCount: 0,
    adoptedCount: 0,
    availableCount: 0,
  });
  const [liveAvailable, setLiveAvailable] = useState<number | null>(null);

  useEffect(() => {
    const unsubStats = onSnapshot(
      doc(db, 'stats', 'public'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as Partial<PublicStats>;
          setStats({
            rescuedCount: Number(d.rescuedCount || 0),
            adoptedCount: Number(d.adoptedCount || 0),
            availableCount: Number(d.availableCount || 0),
          });
        }
      },
      () => {},
    );

    const qAvail = query(collection(db, 'animals'), where('status', '==', 'available'), limit(60));
    const unsubAvail = onSnapshot(
      qAvail,
      (snap) => {
        setLiveAvailable(snap.size);
      },
      () => {},
    );

    return () => {
      unsubStats();
      unsubAvail();
    };
  }, []);

  const availableDisplay = liveAvailable !== null ? liveAvailable : stats.availableCount;

  return (
    <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-6 bg-white border border-stone-200 rounded-2xl p-6 sm:p-7">
      <div>
        <div className="text-2xl sm:text-3xl font-bold text-stone-900 tabular-nums">
          {availableDisplay}
        </div>
        <div className="text-xs sm:text-sm font-medium text-stone-600 mt-1">
          Pets Ready for Adoption
        </div>
      </div>

      <div className="border-l border-stone-200 pl-5 sm:pl-6">
        <div className="text-2xl sm:text-3xl font-bold text-emerald-700 tabular-nums">
          {stats.rescuedCount}
        </div>
        <div className="text-xs sm:text-sm font-medium text-stone-600 mt-1">
          Stray Animals Rescued
        </div>
      </div>

      <div className="lg:border-l border-stone-200 lg:pl-6">
        <div className="text-2xl sm:text-3xl font-bold text-stone-900 tabular-nums">
          {stats.adoptedCount}
        </div>
        <div className="text-xs sm:text-sm font-medium text-stone-600 mt-1">
          Placed in Forever Homes
        </div>
      </div>

      <div className="border-l border-stone-200 pl-5 sm:pl-6">
        <div className="text-2xl sm:text-3xl font-bold text-stone-900 tabular-nums">
          100%
        </div>
        <div className="text-xs sm:text-sm font-medium text-stone-600 mt-1">
          Personal Screening & Vet Care
        </div>
      </div>
    </div>
  );
}

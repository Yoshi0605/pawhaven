'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { useAccount } from './AccountProvider';
import NotificationBell from './NotificationBell';

const NAV_LINKS = [
  { href: '/#how', label: 'How It Works' },
  { href: '/#adopt', label: 'Adopt' },
  { href: '/#report', label: 'Report' },
  { href: '/admin', label: 'Admin' },
];

export default function Header() {
  const pathname = usePathname();
  const { activeAccount, setAccountModalOpen } = useAccount();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (pathname?.startsWith('/admin')) return null;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark only */}
        <Link
          href="/"
          className="text-xl font-bold tracking-tight text-stone-900 whitespace-nowrap shrink-0"
        >
          Pawhaven
        </Link>

        {/* Zone 2: Single-line navigation links */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-stone-600">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="hover:text-emerald-700 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-emerald-700"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Zone 3: Notification bell + Account action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <NotificationBell />
          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {activeAccount ? activeAccount.name.split(' ')[0] : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-stone-700 hover:text-stone-900 rounded-lg"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-stone-200 bg-white px-4 py-3 flex flex-col gap-1.5">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="py-2 px-3 text-sm font-medium text-stone-700 hover:text-emerald-700 rounded-lg hover:bg-stone-50"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}

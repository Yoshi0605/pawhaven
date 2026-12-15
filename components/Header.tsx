'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Menu, ShieldCheck, X } from 'lucide-react';
import { useAccount } from './AccountProvider';
import NotificationBell from './NotificationBell';

const NAV_LINKS = [
  { href: '/#about', label: 'About' },
  { href: '/#how-it-works', label: 'How It Works' },
  { href: '/#report', label: 'Report Stray' },
  { href: '/#animals', label: 'In Care' },
  { href: '/#track', label: 'Track Case' },
];

export default function Header() {
  const pathname = usePathname();
  const { activeAccount, opsRole, setAccountModalOpen } = useAccount();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (pathname?.startsWith('/admin')) return null;

  return (
    <header className="sticky top-0 z-30 bg-[#FAF8F4]/92 backdrop-blur-md border-b border-[#E3E1DA] text-[#23332C]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Wordmark */}
        <Link
          href="/"
          className="font-display text-xl font-bold tracking-tight text-[#23332C] hover:text-[#3E6F58] transition-colors whitespace-nowrap shrink-0"
        >
          Pawhaven
        </Link>

        {/* Zone 2: Primary Public Navigation */}
        <nav className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium text-[#54625B]">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="hover:text-[#23332C] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#3E6F58]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Zone 3: Notifications, Ops Shortcut (if authorized), Account */}
        <div className="flex items-center gap-2 shrink-0">
          <NotificationBell />

          {opsRole && (
            <Link
              href="/admin"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#EEF3EE] hover:bg-[#E1EAE2] border border-[#C9DDD0] text-[#2E5945] transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#3E6F58]" />
              Ops Portal
            </Link>
          )}

          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#3E6F58] hover:bg-[#315946] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {activeAccount ? activeAccount.name.split(' ')[0] : 'Sign In'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#54625B] hover:text-[#23332C] rounded-lg transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden animate-sheet-in border-t border-[#E3E1DA] bg-[#FAF8F4] px-4 py-3 flex flex-col gap-1">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="py-2.5 px-3 text-sm font-medium text-[#23332C] hover:bg-[#EEF3EE] rounded-lg transition-colors"
            >
              {item.label}
            </Link>
          ))}
          {opsRole && (
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className="py-2.5 px-3 text-sm font-semibold text-[#2E5945] rounded-lg hover:bg-[#EEF3EE] transition-colors flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              Operations Portal
            </Link>
          )}
        </div>
      )}
    </header>
  );
}

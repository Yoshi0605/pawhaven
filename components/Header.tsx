'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { useAccount } from './AccountProvider';
import { useLanguage } from './LanguageProvider';
import NotificationBell from './NotificationBell';

export default function Header() {
  const pathname = usePathname();
  const { activeAccount, setAccountModalOpen } = useAccount();
  const { lang, setLang } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (pathname?.startsWith('/admin')) return null;

  const navLinks =
    lang === 'fil'
      ? [
          { href: '/#how', label: 'Paano Gumagana' },
          { href: '/#report', label: 'Mag-ulat' },
          { href: '/#faq', label: 'Mga Tanong' },
        ]
      : [
          { href: '/#how', label: 'How It Works' },
          { href: '/#report', label: 'Report a Stray' },
          { href: '/#faq', label: 'FAQ' },
        ];

  return (
    <header className="sticky top-0 z-30 bg-[#22133B]/95 backdrop-blur border-b border-violet-900/70 text-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-8">
        {/* Zone 1: Brand wordmark only */}
        <Link
          href="/"
          className="text-xl font-bold tracking-tight text-white hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
        >
          Pawhaven
        </Link>

        {/* Zone 2: Public prototype navigation only */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-violet-100">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-amber-400"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Zone 3: Language switch + Notification bell + Account action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center bg-[#160B29] border border-violet-800/80 rounded-lg p-0.5 text-[11px] sm:text-xs font-semibold"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-1.5 sm:px-2 py-1 rounded-md transition-colors duration-200 cursor-pointer ${
                lang === 'en' ? 'bg-amber-400 text-stone-950' : 'text-violet-100 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('fil')}
              className={`px-1.5 sm:px-2 py-1 rounded-md transition-colors duration-200 cursor-pointer ${
                lang === 'fil' ? 'bg-amber-400 text-stone-950' : 'text-violet-100 hover:text-white'
              }`}
            >
              FIL
            </button>
          </div>

          <NotificationBell />

          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {activeAccount ? activeAccount.name.split(' ')[0] : lang === 'fil' ? 'Mag-sign In' : 'Sign In'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-violet-100 hover:text-white rounded-lg transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden animate-sheet-in border-t border-violet-900/70 bg-[#1B0E31] px-4 py-3 flex flex-col gap-1">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="py-2.5 px-3 text-sm font-medium text-violet-50 hover:text-amber-300 rounded-lg hover:bg-violet-900/60 transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}

import type { Metadata } from 'next';
import { DM_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import ErrorBoundary from '@/components/ErrorBoundary';
import { LanguageProvider } from '@/components/LanguageProvider';
import { AccountProvider } from '@/components/AccountProvider';
import Header from '@/components/Header';
import AccountModal from '@/components/AccountModal';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-jakarta',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-dm-sans',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains',
});

export const metadata: Metadata = {
  title: 'Pawhaven: Sta. Mesa Stray Animal Reporting',
  description:
    'Report stray animals in distress around Sta. Mesa, Manila and receive live status updates as staff review your report.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${jakarta.variable} ${dmSans.variable} ${jetbrains.variable}`}
    >
      <body suppressHydrationWarning className="min-h-screen bg-[#f6f3fa] text-zinc-900 antialiased">
        <ErrorBoundary>
          <LanguageProvider>
            <AccountProvider>
              <Header />
              {children}
              <AccountModal />
            </AccountProvider>
          </LanguageProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}

import type { Metadata } from 'next';
import { DM_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import ErrorBoundary from '@/components/ErrorBoundary';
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
  title: 'Pawhaven: Stray Animal Rescue & Permanent Adoption',
  description:
    'Report stray animals in need, receive live status updates, and apply to give rescued pets a loving, permanent home.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${jakarta.variable} ${dmSans.variable} ${jetbrains.variable}`}
    >
      <body suppressHydrationWarning className="min-h-screen bg-stone-50 text-stone-900 antialiased">
        <ErrorBoundary>
          <AccountProvider>
            <Header />
            {children}
            <AccountModal />
          </AccountProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}

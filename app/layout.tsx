import type { Metadata } from 'next';
import { DM_Sans, Fraunces, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import ErrorBoundary from '@/components/ErrorBoundary';
import { AccountProvider } from '@/components/AccountProvider';
import MapsQuotaBanner from '@/components/MapsQuotaBanner';
import Header from '@/components/Header';
import AccountModal from '@/components/AccountModal';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-fraunces',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains',
});

export const metadata: Metadata = {
  title: 'Pawhaven: Animal Welfare, Rescue Coordination & Sanctuary Advocacy',
  description:
    'Community stray animal emergency reporting, medical rehabilitation tracking, permanent adoption screening, and governance transparency.',
  openGraph: {
    title: 'Pawhaven: Animal Welfare, Rescue Coordination & Sanctuary Advocacy',
    description:
      'Report stray animals with GPS precision, track rescue progress in real time, and review veterinary & adoption records.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${fraunces.variable} ${dmSans.variable} ${jetbrains.variable}`}
    >
      <body suppressHydrationWarning className="min-h-screen bg-[#FAF8F4] text-[#23332C] antialiased">
        <ErrorBoundary>
          <AccountProvider>
            <MapsQuotaBanner />
            <Header />
            {children}
            <AccountModal />
          </AccountProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}

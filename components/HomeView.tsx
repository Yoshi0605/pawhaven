'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  ArrowRight,
  ArrowUp,
  ClipboardCheck,
  Compass,
  ExternalLink,
  HeartHandshake,
  Mail,
  Phone,
  Send,
  Stethoscope,
} from 'lucide-react';
import { db } from '@/lib/firebase';
import { PublicStats, ReportUrgency } from '@/lib/types';
import { SITE } from '@/lib/utils';
import ReportForm from './ReportForm';
import AdoptionCatalog from './AdoptionCatalog';
import TrackingLookup from './TrackingLookup';
import PoliciesHub from './PoliciesHub';

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    icon: Send,
    title: 'Report Sighting',
    desc: 'Pin GPS location, urgency level, and optional photos without needing an account.',
  },
  {
    num: '02',
    icon: ClipboardCheck,
    title: 'Manual Review',
    desc: 'Coordinators verify details and safety conditions before assigning field help.',
  },
  {
    num: '03',
    icon: Stethoscope,
    title: 'Veterinary Care',
    desc: 'Intake records track vaccines, anti-rabies shots, quarantine, and recovery.',
  },
  {
    num: '04',
    icon: HeartHandshake,
    title: 'Permanent Placement',
    desc: 'Cleared animals enter vetted adoption screening or lifelong sanctuary care.',
  },
];

const CORE_VALUES = [
  [
    'P',
    'Protection',
    'Safeguarding stray and neglected animals from road hazards, hunger, and harm.',
  ],
  [
    'A',
    'Accountability',
    'Logging every rescue, veterinary update, and custody transfer clearly.',
  ],
  [
    'L',
    'Lifelong Care',
    'Committing to permanent homes or lifelong sanctuary residency.',
  ],
  [
    'A',
    'Advocacy',
    'Promoting responsible pet guardianship and RA 8485 / RA 9482 awareness.',
  ],
  [
    'G',
    'Genuine Compassion',
    'Treating every animal, reporter, and adopter with patience and empathy.',
  ],
  [
    'I',
    'Integrity',
    'Operating transparently, protecting privacy, and refusing live fundraising.',
  ],
] as const;

export default function HomeView({ mapsApiKey }: { mapsApiKey?: string }) {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [quickUrgency, setQuickUrgency] = useState<ReportUrgency>('Urgent');
  const [quickSpecies, setQuickSpecies] = useState('Dog');
  const [quickLandmark, setQuickLandmark] = useState('');

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'stats', 'public'),
      (snap) => {
        if (snap.exists()) {
          setStats(snap.data() as PublicStats);
        }
      },
      () => {
        // Public stats optional before first coordinator sync
      },
    );
    return () => unsub();
  }, []);

  const handleQuickStartReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('pawhaven-prefill-report', {
          detail: {
            urgency: quickUrgency,
            species: quickSpecies,
            landmark: quickLandmark.trim(),
          },
        }),
      );
      document.getElementById('report')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <main id="top">
      {/* Calm Personal Advocacy Hero */}
      <section className="pt-10 pb-14 sm:pt-14 sm:pb-18 bg-linear-to-b from-[#EAF1EB] via-[#F3F6F2] to-[#FAF8F4] border-b border-[#E3E1DA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 animate-fade-up">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3E6F58]">
                Personal Animal Welfare Initiative
              </p>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-semibold tracking-tight leading-[1.08] mt-3">
                <span className="text-[#23332C] block">Calm, accountable rescue</span>
                <span className="text-[#4B7E65] block mt-1">for every stray in our care.</span>
              </h1>

              <p className="text-base sm:text-lg text-[#54625B] mt-4 leading-relaxed max-w-xl">
                A personal advocacy initiative replacing scattered social posts with documented
                stray reporting, veterinary tracking, and permanent placement.
              </p>

              {/* Strictly Essential Outcome Metrics */}
              <div className="mt-7 pt-5 border-t border-[#DAE4DC] flex flex-wrap items-center gap-x-8 gap-y-2.5 text-xs sm:text-sm text-[#54625B]">
                <div>
                  <strong className="font-mono text-base sm:text-lg font-semibold text-[#23332C] tabular-nums mr-1.5">
                    {stats?.rescuedCount ?? 0}
                  </strong>
                  Rescued
                </div>
                <div>
                  <strong className="font-mono text-base sm:text-lg font-semibold text-[#3E6F58] tabular-nums mr-1.5">
                    {stats?.adoptedCount ?? 0}
                  </strong>
                  Adopted
                </div>
                <div>
                  <strong className="font-mono text-base sm:text-lg font-semibold text-[#23332C] tabular-nums mr-1.5">
                    {stats?.sanctuaryCount ?? 0}
                  </strong>
                  In Sanctuary
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 animate-fade-up delay-1">
              <div className="aspect-4/3 rounded-2xl overflow-hidden border border-[#DAE4DC] bg-white shadow-sm">
                <img
                  src="/images/community-aspin.jpg"
                  alt="Community dog resting calmly on a quiet neighborhood sidewalk"
                  className="w-full h-full object-cover transition-transform duration-500 ease-out hover:scale-[1.02]"
                />
              </div>
            </div>
          </div>

          {/* Focused Quick Triage Bar */}
          <form
            onSubmit={handleQuickStartReport}
            className="mt-10 bg-white border border-[#DCE4DC] rounded-2xl shadow-sm p-3 sm:p-4 animate-fade-up delay-2"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-3">
                <label
                  htmlFor="hero-urgency"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-[#64716B] mb-1"
                >
                  Situation Urgency
                </label>
                <select
                  id="hero-urgency"
                  value={quickUrgency}
                  onChange={(e) => setQuickUrgency(e.target.value as ReportUrgency)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF8F4] border border-[#E3E1DA] rounded-xl text-[#23332C] focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                >
                  <option value="Emergency">Emergency (Injured / Danger)</option>
                  <option value="Urgent">Urgent (Stranded / Weak)</option>
                  <option value="Standard">Standard Sighting</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="hero-species"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-[#64716B] mb-1"
                >
                  Animal
                </label>
                <select
                  id="hero-species"
                  value={quickSpecies}
                  onChange={(e) => setQuickSpecies(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF8F4] border border-[#E3E1DA] rounded-xl text-[#23332C] focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                >
                  <option value="Dog">Dog (Aspin)</option>
                  <option value="Cat">Cat (Puspin)</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="hero-landmark"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-[#64716B] mb-1"
                >
                  Nearby Street or Landmark
                </label>
                <input
                  id="hero-landmark"
                  type="text"
                  value={quickLandmark}
                  onChange={(e) => setQuickLandmark(e.target.value)}
                  placeholder="Street or nearby landmark"
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF8F4] border border-[#E3E1DA] rounded-xl text-[#23332C] placeholder:text-[#8E9B94] focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
                />
              </div>

              <div className="md:col-span-4 flex flex-wrap sm:flex-nowrap items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#3E6F58] hover:bg-[#315946] text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Start Rescue Report</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#animals"
                  className="inline-flex items-center justify-center px-3.5 py-2.5 bg-[#EEF3EE] hover:bg-[#E1EAE2] text-[#2E5945] text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
                >
                  Animals in Care
                </a>
                <a
                  href="#track"
                  aria-label="Track existing case code"
                  className="inline-flex items-center justify-center p-2.5 border border-[#E3E1DA] hover:bg-[#FAF8F4] text-[#54625B] hover:text-[#23332C] rounded-xl transition-colors shrink-0"
                  title="Track Case"
                >
                  <Compass className="w-4 h-4 text-[#3E6F58]" />
                </a>
              </div>
            </div>
          </form>

          <p className="mt-3 text-xs text-[#64716B] px-1">
            Personal welfare initiative. For life-threatening trauma, contact a licensed veterinary
            clinic immediately.
          </p>
        </div>
      </section>

      {/* Dedicated Section 1: What Is Pawhaven & Core Values */}
      <section id="about" className="py-16 sm:py-20 bg-[#FAF8F4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3E6F58]">
                What Is Pawhaven
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold text-[#23332C] tracking-tight">
                Personal Animal Welfare Advocacy
              </h2>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <p className="text-[#54625B] leading-relaxed">
                Pawhaven is a personal, student-founded animal welfare advocacy initiative, not a
                business, foster agency, or fundraising charity. It organizes stray rescue reporting,
                veterinary documentation, and permanent adoption or sanctuary placement in one clear
                record system.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#EEF3EE] hover:bg-[#E1EAE2] text-[#2E5945] text-xs sm:text-sm font-semibold rounded-lg transition-colors"
                >
                  <span>See How It Works</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#policies"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-[#F3F1EB] border border-[#D4D2CA] text-[#23332C] text-xs sm:text-sm font-semibold rounded-lg transition-colors"
                >
                  <span>Governance &amp; Policies</span>
                </a>
              </div>
            </div>
          </div>

          <div className="pt-10 border-t border-[#E3E1DA]">
            <div className="mb-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3E6F58]">
                Core Values: P.A.L.A.G.I.
              </p>
              <h3 className="text-xl sm:text-2xl font-semibold text-[#23332C] mt-1">
                Six Guiding Principles
              </h3>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {CORE_VALUES.map(([letter, word, body]) => (
                <div
                  key={word}
                  className="bg-white border border-[#E3E1DA] rounded-xl p-5 space-y-1.5"
                >
                  <h4 className="text-base font-semibold text-[#23332C]">
                    <span className="text-[#3E6F58] font-mono mr-2">{letter}.</span>
                    {word}
                  </h4>
                  <p className="text-sm text-[#54625B] leading-relaxed">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated Section 2: How It Works */}
      <section id="how-it-works" className="py-16 sm:py-20 bg-white border-t border-[#E3E1DA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3E6F58]">
              How It Works
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold text-[#23332C] tracking-tight mt-1.5">
              Four Clear Stages from Report to Placement
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HOW_IT_WORKS_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="rounded-2xl bg-[#FAF8F4] border border-[#E3E1DA] p-5 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-[#EEF3EE] border border-[#D5E2D8] text-[#3E6F58] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-mono font-semibold text-[#3E6F58] tabular-nums">
                      STEP {step.num}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[#23332C]">{step.title}</h3>
                    <p className="text-sm text-[#54625B] mt-1 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Primary Module 1: Stray & Emergency Reporting */}
      <ReportForm mapsApiKey={mapsApiKey} />

      {/* Primary Module 2: Animals in Care & Adoption */}
      <AdoptionCatalog />

      {/* Primary Module 3: Dedicated Case Lookup & Active Case Progress */}
      <TrackingLookup />

      {/* Primary Module 4: Governance & RA 10173 Privacy Hub */}
      <PoliciesHub />

      {/* Balanced Botanical Footer */}
      <footer className="bg-[#23332C] text-[#D7DFDA] border-t border-[#2E4239]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 text-sm pb-10 border-b border-[#32473E]">
            <div className="md:col-span-5 space-y-3">
              <div className="font-display text-2xl font-bold text-white tracking-tight">
                {SITE.name}
              </div>
              <p className="text-sm text-[#B7C4BC] leading-relaxed max-w-md">
                Personal animal welfare, rescue coordination, and sanctuary initiative preparing
                compliant operations under RA 8485, RA 9482, and RA 10173.
              </p>
              <p className="text-xs text-[#8FA398]">
                Advocacy and rescue coordination only. No live donations or temporary fostering.
              </p>
            </div>

            <div className="md:col-span-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B4D1BF]">
                Navigate
              </h3>
              <ul className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-[#D7DFDA]">
                <li>
                  <a href="#about" className="hover:text-white transition-colors">
                    What Is Pawhaven
                  </a>
                </li>
                <li>
                  <a href="#animals" className="hover:text-white transition-colors">
                    Animals in Care
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-white transition-colors">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="#track" className="hover:text-white transition-colors">
                    Track Case
                  </a>
                </li>
                <li>
                  <a href="#report" className="hover:text-white transition-colors">
                    Report a Stray
                  </a>
                </li>
                <li>
                  <a href="#policies" className="hover:text-white transition-colors">
                    Policies &amp; Privacy
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B4D1BF]">
                Coordination
              </h3>
              <ul className="space-y-2.5 text-[#D7DFDA]">
                <li className="flex items-start gap-2">
                  <Mail className="w-4 h-4 text-[#93BEAA] shrink-0 mt-0.5" />
                  <a href={`mailto:${SITE.email}`} className="hover:text-white break-all">
                    {SITE.email}
                  </a>
                </li>
                {SITE.hotline && (
                  <li className="flex items-start gap-2">
                    <Phone className="w-4 h-4 text-[#93BEAA] shrink-0 mt-0.5" />
                    <a href={`tel:${SITE.hotline.replace(/\s+/g, '')}`} className="hover:text-white">
                      {SITE.hotline}
                    </a>
                  </li>
                )}
                {SITE.facebookUrl && (
                  <li className="flex items-start gap-2">
                    <ExternalLink className="w-4 h-4 text-[#93BEAA] shrink-0 mt-0.5" />
                    <a
                      href={SITE.facebookUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-white"
                    >
                      Official Community Page
                    </a>
                  </li>
                )}
                <li className="pt-0.5">
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B4D1BF] hover:text-white transition-colors"
                  >
                    <span>Operations Portal</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A5B3AB]">
            <p>© 2026 {SITE.name} Personal Initiative. No live monetary donations processed.</p>
            <div className="flex items-center gap-5">
              <span className="font-mono text-[#8FA398]">RA 8485 · RA 9482 · RA 10173</span>
              <a
                href="#top"
                className="inline-flex items-center gap-1.5 text-[#D7DFDA] hover:text-white transition-colors"
              >
                <span>Back to top</span>
                <ArrowUp className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}

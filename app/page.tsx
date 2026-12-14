import Link from 'next/link';
import { ArrowRight, ArrowUp, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { SITE } from '@/lib/utils';
import HomeImpactStrip from '@/components/HomeImpactStrip';
import AdoptCatalog from '@/components/AdoptCatalog';
import ReportForm from '@/components/ReportForm';

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Report a Sighting',
    desc: 'Share the animal’s condition, urgency, photo, and street landmark in under two minutes so help is never lost in group chats.',
  },
  {
    num: '02',
    title: 'Personal Review & Dispatch',
    desc: 'Our shelter team checks every report by hand, prioritizing urgent injuries before sending rescuers to the pinned location.',
  },
  {
    num: '03',
    title: 'Medical Care & Recovery',
    desc: 'Every rescued animal receives a veterinary exam, anti-rabies vaccination, deworming, and quiet time to heal.',
  },
  {
    num: '04',
    title: 'Thoughtful Permanent Adoption',
    desc: 'Healthy, cleared pets appear in our live adoption catalog with complete health histories and personal family screening.',
  },
];

const CORE_VALUES = [
  {
    letter: 'P',
    word: 'Protection',
    body: 'Keeping stray, abandoned, and neglected animals safe from harm, hunger, and preventable suffering.',
  },
  {
    letter: 'A',
    word: 'Accountability',
    body: 'Recording every rescue, checkup, vaccination, and adoption placement clearly from start to finish.',
  },
  {
    letter: 'L',
    word: 'Lifelong Care',
    body: 'Caring for animals inside our shelter while ensuring every adoptive home is ready for a lifetime commitment.',
  },
  {
    letter: 'A',
    word: 'Advocacy',
    body: 'Encouraging responsible pet ownership and organized community reporting across local neighborhoods.',
  },
  {
    letter: 'G',
    word: 'Genuine Compassion',
    body: 'Meeting every rescued animal, citizen reporter, and future adopter with patience, kindness, and respect.',
  },
  {
    letter: 'I',
    word: 'Integrity',
    body: 'Protecting personal contact details and conducting honest, human-led adoption screening.',
  },
];

const FAQS = [
  [
    'How will I know when my report or adoption application is updated?',
    'Whenever our team updates your case, the notification bell at the top of the page shows an unread badge along with a brief pop-up alert.',
  ],
  [
    'Can I sign in with Google or use a test email profile?',
    'Yes. Click Sign In at the top right to connect a Google account and sync your updates across devices, or create a local profile using any name and email.',
  ],
  [
    'How does permanent adoption screening work?',
    'Our staff review each application personally, looking at your living space, daily routine, and readiness before scheduling a short call or home check.',
  ],
  [
    'How is my personal contact information protected?',
    'Phone numbers, street addresses, and adoption applications are stored privately so only your signed-in account and authorized shelter staff can view them.',
  ],
];

export default function HomePage() {
  return (
    <main id="top">
      {/* Hero Section */}
      <section className="py-14 sm:py-20 bg-stone-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center animate-fade-up">
              <p className="text-xs font-semibold tracking-wide text-emerald-700">
                Sta. Mesa Community Rescue & Adoption Sanctuary
              </p>
              <h1 className="text-4xl sm:text-5xl font-bold text-stone-900 tracking-tight leading-[1.08] mt-3">
                Compassionate stray rescue and permanent adoption.
              </h1>
              <p className="text-base sm:text-lg text-stone-600 mt-5 leading-relaxed max-w-xl">
                Report animals in need with clear location pins, follow real-time rescue alerts, and meet vaccinated pets ready for a safe forever home.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#report"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Report a Stray Animal
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#adopt"
                  className="px-5 py-3 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Meet Adoptable Pets
                </a>
              </div>

              <div className="mt-8 pt-6 border-t border-stone-200 flex items-center gap-2.5 text-xs text-stone-600">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Every rescue report and adoption application is reviewed personally by shelter staff.</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] sm:min-h-[380px] rounded-2xl overflow-hidden border border-stone-200 bg-stone-200">
                <img
                  src="/images/hero-sanctuary.jpg"
                  alt="Rescued puppy and kitten resting comfortably in the Pawhaven sanctuary"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          <HomeImpactStrip />
        </div>
      </section>

      {/* How It Works */}
      <section id="how" className="py-24 bg-white border-t border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <p className="text-xs font-semibold tracking-wide text-emerald-700">How Rescue Works</p>
              <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight mt-2">
                A Clear Path from Street to Home
              </h2>
              <p className="text-stone-600 mt-4 leading-relaxed">
                Stray rescue requests often get buried in group chats and scattered social media posts. Pawhaven brings everything into one clear process, from a community sighting and veterinary checkup to permanent adoption.
              </p>
              <div className="mt-6">
                <a
                  href="#adopt"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  Browse adoptable pets
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-stone-200 border-y border-stone-200">
              {WORKFLOW_STEPS.map((step) => (
                <div key={step.num} className="py-6 flex gap-6 items-start">
                  <div className="font-mono text-sm font-bold text-emerald-700 pt-0.5 shrink-0">
                    {step.num}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-stone-900">{step.title}</h3>
                    <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Core Values: P.A.L.A.G.I. */}
          <div className="mt-20 pt-14 border-t border-stone-200">
            <div className="max-w-2xl mb-10">
              <h3 className="text-2xl font-bold text-stone-900">Guided by P.A.L.A.G.I.</h3>
              <p className="text-sm text-stone-600 mt-2">
                Rooted in the Filipino word meaning &ldquo;always,&rdquo; these six principles guide every rescue, checkup, and adoption placement.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-8">
              {CORE_VALUES.map((item) => (
                <div key={item.word} className="space-y-1.5">
                  <h4 className="text-sm font-bold text-stone-900">
                    <span className="text-emerald-700 font-mono mr-1.5">{item.letter}.</span>
                    {item.word}
                  </h4>
                  <p className="text-sm text-stone-600 leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Live-Synced Adoptable Animals */}
      <AdoptCatalog />

      {/* Public Stray Reporting */}
      <ReportForm />

      {/* FAQ & Contact */}
      <section className="py-24 bg-stone-50 border-t border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold tracking-wide text-emerald-700">Questions & Privacy</p>
            <h2 className="text-3xl font-bold text-stone-900 tracking-tight mt-2">
              Frequently Asked Questions
            </h2>
            <div className="mt-6 divide-y divide-stone-200 border-y border-stone-200">
              {FAQS.map(([q, a]) => (
                <details key={q} className="py-5 group">
                  <summary className="text-sm sm:text-base font-semibold text-stone-900 cursor-pointer list-none flex items-center justify-between gap-4">
                    <span>{q}</span>
                    <span className="text-stone-400 group-open:rotate-45 transition-transform text-lg leading-none shrink-0">
                      +
                    </span>
                  </summary>
                  <p className="text-sm text-stone-600 mt-3 leading-relaxed pr-6">{a}</p>
                </details>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white border border-stone-200 rounded-2xl p-7 sm:p-8">
              <h2 className="text-xl font-bold text-stone-900">Sanctuary Coordination Desk</h2>
              <p className="text-sm text-stone-600 mt-2 leading-relaxed">
                Need help with an urgent rescue or want to follow up on an adoption application? Reach our team directly.
              </p>

              <div className="mt-6 space-y-5 text-sm">
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-emerald-700 mt-1 shrink-0" />
                  <div>
                    <div className="text-xs text-stone-500">Rescue Hotline</div>
                    <a
                      href={`tel:${SITE.hotline.replace(/\s+/g, '')}`}
                      className="font-semibold text-stone-900 hover:text-emerald-700"
                    >
                      {SITE.hotline}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-emerald-700 mt-1 shrink-0" />
                  <div>
                    <div className="text-xs text-stone-500">Email</div>
                    <a href={`mailto:${SITE.email}`} className="font-semibold text-stone-900 hover:text-emerald-700">
                      {SITE.email}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-emerald-700 mt-1 shrink-0" />
                  <div>
                    <div className="text-xs text-stone-500">Service Area</div>
                    <div className="font-semibold text-stone-900">{SITE.address}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-stone-900 text-stone-300 border-t border-stone-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="pb-12 border-b border-stone-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-lg">
              <div className="text-2xl font-bold text-white tracking-tight">{SITE.name}</div>
              <p className="text-sm text-stone-400 mt-2 leading-relaxed">
                Dedicated to organized stray rescue reporting, veterinary care accountability, and lifelong permanent adoption.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href="#report"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                Report an Animal
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#adopt"
                className="px-5 py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-100 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                Adopt a Pet
              </a>
            </div>
          </div>

          <div className="py-12 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-white tracking-wide">Explore</h3>
              <ul className="space-y-2.5 text-stone-400">
                <li>
                  <a href="#how" className="hover:text-white transition-colors">
                    How Rescue Works
                  </a>
                </li>
                <li>
                  <a href="#adopt" className="hover:text-white transition-colors">
                    Adoptable Pets
                  </a>
                </li>
                <li>
                  <a href="#report" className="hover:text-white transition-colors">
                    Report a Stray
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold text-white tracking-wide">Care Standards</h3>
              <ul className="space-y-2.5 text-stone-400">
                <li>Anti-Rabies & Vaccination Logs</li>
                <li>Personal Home Screening</li>
                <li>P.A.L.A.G.I. Core Principles</li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold text-white tracking-wide">Contact</h3>
              <ul className="space-y-2.5 text-stone-400">
                <li>
                  <a href={`tel:${SITE.hotline.replace(/\s+/g, '')}`} className="hover:text-white transition-colors">
                    {SITE.hotline}
                  </a>
                </li>
                <li>
                  <a href={`mailto:${SITE.email}`} className="hover:text-white transition-colors">
                    {SITE.email}
                  </a>
                </li>
                <li className="text-stone-400">{SITE.address}</li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold text-white tracking-wide">Staff & Privacy</h3>
              <ul className="space-y-2.5 text-stone-400">
                <li>
                  <Link href="/admin" className="hover:text-white transition-colors">
                    Staff Admin Console
                  </Link>
                </li>
                <li>Private Reporter Records</li>
                <li>HTTPS Secured Platform</li>
              </ul>
            </div>
          </div>

          <div className="pt-8 border-t border-stone-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-500">
            <p>
              © 2026 {SITE.name} Animal Rescue & Adoption Initiative. Built for caring rescue coordination and adoption.
            </p>
            <a
              href="#top"
              className="inline-flex items-center gap-1.5 text-stone-400 hover:text-white transition-colors"
            >
              <span>Back to top</span>
              <ArrowUp className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </footer>
    </main>
  );
}

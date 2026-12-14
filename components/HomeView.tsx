'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  BellRing,
  ClipboardCheck,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Send,
} from 'lucide-react';
import { SITE } from '@/lib/utils';
import { useLanguage } from './LanguageProvider';
import ReportForm from './ReportForm';

export default function HomeView() {
  const { lang } = useLanguage();

  const quickSteps =
    lang === 'fil'
      ? [
          {
            icon: Send,
            num: '1',
            title: 'Mag-ulat',
            desc: 'Ilagay ang lokasyon, kalagayan, at larawan ng hayop.',
          },
          {
            icon: ClipboardCheck,
            num: '2',
            title: 'Susuriin ng staff',
            desc: 'Bineberipika namin ang ulat at inuuna ang malubhang kaso.',
          },
          {
            icon: BellRing,
            num: '3',
            title: 'Makakatanggap ka ng update',
            desc: 'Lalabas sa bell icon kapag nasuri o na-aksyunan na ang ulat.',
          },
        ]
      : [
          {
            icon: Send,
            num: '1',
            title: 'Report',
            desc: 'Pin the street or landmark and describe what the animal needs.',
          },
          {
            icon: ClipboardCheck,
            num: '2',
            title: 'Staff reviews',
            desc: 'Every report is checked manually so urgent cases get attention first.',
          },
          {
            icon: BellRing,
            num: '3',
            title: 'You get updates',
            desc: 'See live status changes in the notification bell as your report moves forward.',
          },
        ];

  const detailedSteps =
    lang === 'fil'
      ? [
          {
            num: '01',
            title: 'Mabilis na Pag-uulat ng Lokasyon',
            desc: 'Hindi na kailangang malunod sa mga group chat o comment section. Isumite ang eksaktong kalye, landmark, o GPS pin sa loob ng dalawang minuto.',
          },
          {
            num: '02',
            title: 'Manwal na Pagsusuri ng Staff',
            desc: 'Sinusuri ng tao ang bawat ulat. Walang awtomatikong pagpapadala upang masigurong tama at ligtas ang bawat hakbang.',
          },
          {
            num: '03',
            title: 'Direktang Abiso sa Notification Bell',
            desc: 'Kapag nabasa na, may papunta nang grupo, o sarado na ang kaso, makikita mo agad ang abiso sa itaas ng pahina.',
          },
        ]
      : [
          {
            num: '01',
            title: 'Structured Sighting Intake',
            desc: 'Instead of losing stray sightings inside social media comments and group chats, pin the exact street, landmark, or GPS point in under two minutes.',
          },
          {
            num: '02',
            title: 'Human Review & Triage',
            desc: 'Every submission is checked manually by staff before any follow-up action is taken, helping prioritize visibly injured or vulnerable animals.',
          },
          {
            num: '03',
            title: 'Clear Status Notifications',
            desc: 'As staff update your report from Received to Reviewed or Assisted, your notification bell updates automatically without forcing you to guess.',
          },
        ];

  const coreValues =
    lang === 'fil'
      ? [
          ['P', 'Protection', 'Pagprotekta sa mga ligaw at napabayaang hayop laban sa kapahamakan.'],
          ['A', 'Accountability', 'Malinaw na pagtatala ng bawat ulat at aksyon ng team.'],
          ['L', 'Lifelong Care', 'Pagtataguyod ng pangmatagalang pag-aalaga at pagiging responsableng tagapag-alaga.'],
          ['A', 'Advocacy', 'Paghihikayat ng maayos at responsableng pag-uulat sa komunidad.'],
          ['G', 'Genuine Compassion', 'Pagbibigay ng malasakit at paggalang sa mga hayop at nag-uulat.'],
          ['I', 'Integrity', 'Pagprotekta sa pribadong impormasyon at tapat na komunikasyon sa publiko.'],
        ]
      : [
          ['P', 'Protection', 'Helping safeguard stray and neglected animals from preventable harm.'],
          ['A', 'Accountability', 'Keeping clear, organized records of every report reviewed by staff.'],
          ['L', 'Lifelong Care', 'Encouraging responsible community care and long-term welfare awareness.'],
          ['A', 'Advocacy', 'Replacing scattered social posts with calm, reliable community reporting.'],
          ['G', 'Genuine Compassion', 'Treating every animal and concerned citizen with patience and respect.'],
          ['I', 'Integrity', 'Being honest about our prototype scope and protecting your contact privacy.'],
        ];

  const faqs =
    lang === 'fil'
      ? [
          [
            'Paano ko malalaman kung nasuri na ang ulat ko?',
            'May lalabas na bilang at maikling pop-up sa notification bell sa itaas kapag na-update ng staff ang status ng ulat mo.',
          ],
          [
            'Emergency rescue hotline ba ito?',
            'Hindi. Ito ay isang prototype reporting tool para sa pilot testing sa Sta. Mesa. Para sa malubhang sugatang hayop, tumawag o pumunta agad sa pinakamalapit na vet.',
          ],
          [
            'Kailangan ko ba ng Google account para makapag-ulat?',
            'Hindi. Maaari kang mag-sign in gamit ang Google o gumamit ng kahit anong pangalan at email upang maihiwalay at masundan ang iyong mga ulat.',
          ],
          [
            'Sino ang nakakakita ng phone number at address ko?',
            'Ang mga personal na detalye ay nakatago sa publiko at tanging ang account mo at awtorisadong staff lamang ang maaaring makakita.',
          ],
        ]
      : [
          [
            'How will I know when my report is reviewed?',
            'Whenever staff update your report, the notification bell in the top bar shows an unread badge and a short alert with the new status.',
          ],
          [
            'Is this a 24/7 emergency dispatch service?',
            "No. This is an early-stage prototype for Sta. Mesa community reporting. For badly injured animals, contact a vet right away. This isn't an emergency line.",
          ],
          [
            'Do I need a Google account to submit a report?',
            'No. You can sign in with Google to sync across devices, or simply submit with your contact info or a guest profile on this browser.',
          ],
          [
            'Who can see my phone number and details?',
            'Personal contact details are private in the database and restricted to your signed-in account and authorized staff.',
          ],
        ];

  return (
    <main id="top">
      {/* Deep Plum-Violet Gradient Hero */}
      <section
        className="py-12 sm:py-18 bg-linear-to-br from-[#1E1035] via-[#341A63] to-[#4C2485] text-white"
        style={{
          backgroundImage:
            'radial-gradient(circle at 82% 18%, rgba(251, 191, 36, 0.14), transparent 46%), linear-gradient(135deg, #1E1035 0%, #341A63 52%, #4C2485 100%)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 flex flex-col justify-center animate-fade-up">
              <p className="text-xs font-bold tracking-wide text-amber-300">
                Sta. Mesa Community Stray Reporting Prototype
              </p>

              <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight leading-[1.1] mt-3">
                {lang === 'fil'
                  ? 'May nakitang ligaw na hayop na nangangailangan ng tulong? I-ulat at sundan ang update.'
                  : 'See a stray animal in need? Report it and track what happens next.'}
              </h1>

              <p className="text-base sm:text-lg text-violet-100 mt-4 leading-relaxed max-w-xl">
                {lang === 'fil'
                  ? 'Ilagay ang eksaktong kalye o landmark, magdagdag ng larawan kung ligtas, at makatanggap ng abiso kapag sinuri ng staff ang iyong ulat.'
                  : 'Pin the exact street or landmark, attach a photo when safe, and get notified in your bell icon as staff review your report.'}
              </p>

              {/* Single Prominent Primary CTA */}
              <div className="mt-7">
                <a
                  href="#report"
                  className="group inline-flex items-center justify-center gap-2.5 w-full sm:w-auto px-7 py-4 bg-amber-400 hover:bg-amber-300 text-stone-950 text-base font-bold rounded-xl transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] shadow-lg whitespace-nowrap"
                >
                  <span>{lang === 'fil' ? 'Mag-ulat ng Ligaw na Hayop' : 'Report a Stray Animal'}</span>
                  <ArrowRight className="w-5 h-5 transition-transform duration-200 group-hover:translate-x-1" />
                </a>
              </div>

              {/* Required Emergency Disclaimer Right Near the Report Button */}
              <div className="mt-4 p-3.5 rounded-xl bg-[#160B29]/75 border border-amber-400/50 text-amber-100 flex items-start gap-2.5 text-xs sm:text-sm leading-snug max-w-xl">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>
                  {lang === 'fil'
                    ? 'Para sa malubhang sugatang hayop, tumawag o pumunta agad sa beterinaryo. Hindi ito emergency hotline.'
                    : "For badly injured animals, contact a vet right away. This isn't an emergency line."}
                </span>
              </div>
            </div>

            {/* Authentic Local Community Dog Photo */}
            <div className="lg:col-span-6 animate-fade-up delay-1">
              <figure className="rounded-2xl overflow-hidden border border-violet-300/25 bg-[#160B29] shadow-xl">
                <div className="aspect-4/3 overflow-hidden">
                  <img
                    src="/images/community-aspin.jpg"
                    alt="Community Philippine Aspin resting calmly on a shaded neighborhood sidewalk in Manila"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out hover:scale-[1.02]"
                  />
                </div>
                <figcaption className="px-4 py-2.5 bg-[#160B29]/95 border-t border-violet-900/70 text-xs text-violet-100">
                  {lang === 'fil'
                    ? 'Pilot area ng pag-uulat: mga kalye at barangay malapit sa Sta. Mesa, Maynila.'
                    : 'Pilot reporting area: neighborhood streets around Sta. Mesa, Manila.'}
                </figcaption>
              </figure>
            </div>
          </div>

          {/* Short 3-Step "How it works" Line Under Hero */}
          <div
            aria-label={lang === 'fil' ? 'Tatlong hakbang' : 'How it works summary'}
            className="mt-10 sm:mt-12 grid sm:grid-cols-3 gap-4"
          >
            {quickSteps.map((step, idx) => {
              const Icon = step.icon;
              const delayClass = idx === 0 ? 'delay-1' : idx === 1 ? 'delay-2' : 'delay-3';
              return (
                <div
                  key={step.num}
                  className={`animate-fade-up ${delayClass} bg-[#FAF8FD] text-zinc-950 rounded-xl p-5 border border-violet-200/80 flex items-start gap-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md`}
                >
                  <div className="w-10 h-10 rounded-lg bg-violet-800 text-white flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-zinc-950">
                      {step.num}. {step.title}
                    </div>
                    <p className="text-xs sm:text-sm text-zinc-700 mt-1 leading-snug">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Public Stray Reporting Form (Primary Prototype Module) */}
      <ReportForm />

      {/* Detailed How It Works & P.A.L.A.G.I. */}
      <section id="how" className="py-16 sm:py-24 bg-[#FAF8FD] border-t border-violet-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <p className="text-xs font-bold tracking-wide text-violet-900">
                {lang === 'fil' ? 'Paano Gumagana ang Prototype' : 'How the Reporting Loop Works'}
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight mt-2">
                {lang === 'fil'
                  ? 'Mula sa Sighting Hanggang sa Pagsusuri'
                  : 'From Street Sighting to Clear Follow-Up'}
              </h2>
              <p className="text-zinc-800 mt-4 leading-relaxed">
                {lang === 'fil'
                  ? 'Kadalasang natatabunan ang mga post tungkol sa ligaw na hayop sa social media. Sa Pawhaven, maayos na naitatala ang bawat ulat at malinaw mong nakikita ang bawat update.'
                  : 'Stray sightings often get buried inside group chats and comment threads. Pawhaven keeps reports organized in one place and notifies you when staff review them.'}
              </p>
              <div className="mt-6">
                <a
                  href="#report"
                  className="group inline-flex items-center gap-2 px-5 py-3 bg-violet-800 hover:bg-violet-900 text-white text-sm font-bold rounded-lg transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  <span>{lang === 'fil' ? 'Mag-ulat Ngayon' : 'Submit a Stray Report'}</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-violet-200 border border-violet-200 bg-white rounded-2xl px-6 shadow-xs">
              {detailedSteps.map((step) => (
                <div key={step.num} className="py-6 flex gap-5 sm:gap-6 items-start">
                  <div className="font-mono text-sm font-bold text-violet-800 pt-0.5 shrink-0">
                    {step.num}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-zinc-950">{step.title}</h3>
                    <p className="text-sm text-zinc-700 mt-1.5 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Core Values: P.A.L.A.G.I. */}
          <div className="mt-16 sm:mt-20 pt-12 border-t border-violet-200">
            <div className="max-w-2xl mb-8">
              <h3 className="text-2xl font-bold text-zinc-950">
                {lang === 'fil' ? 'Ginagabayan ng P.A.L.A.G.I.' : 'Guided by P.A.L.A.G.I.'}
              </h3>
              <p className="text-sm text-zinc-700 mt-2">
                {lang === 'fil'
                  ? 'Mula sa salitang Filipino na nangangahulugang "palagi," ito ang anim na haligi ng proyektong ito.'
                  : 'Rooted in the Filipino word meaning "always," these six principles guide how this student-built platform handles reports and community trust.'}
              </p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {coreValues.map(([letter, word, body]) => (
                <div
                  key={word}
                  className="bg-white border border-violet-200 rounded-xl p-5 space-y-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-400 hover:shadow-sm"
                >
                  <h4 className="text-sm font-bold text-zinc-950">
                    <span className="text-violet-800 font-mono mr-1.5">{letter}.</span>
                    {word}
                  </h4>
                  <p className="text-sm text-zinc-700 leading-relaxed">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ & Real Contact Point */}
      <section id="faq" className="py-16 sm:py-24 bg-[#F0ECF7] border-t border-violet-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-10 lg:gap-12">
          <div className="lg:col-span-7">
            <p className="text-xs font-bold tracking-wide text-violet-900">
              {lang === 'fil' ? 'Mga Tanong at Pribasiya' : 'Questions & Privacy'}
            </p>
            <h2 className="text-3xl font-bold text-zinc-950 tracking-tight mt-2">
              {lang === 'fil' ? 'Mga Madalas Itanong' : 'Frequently Asked Questions'}
            </h2>
            <div className="mt-6 divide-y divide-violet-200 border border-violet-200 bg-white rounded-2xl px-6 shadow-xs">
              {faqs.map(([q, a]) => (
                <details key={q} className="py-5 group">
                  <summary className="text-sm sm:text-base font-bold text-zinc-950 cursor-pointer list-none flex items-center justify-between gap-4">
                    <span>{q}</span>
                    <span className="text-violet-800 group-open:rotate-45 transition-transform duration-200 text-lg leading-none shrink-0">
                      +
                    </span>
                  </summary>
                  <p className="text-sm text-zinc-700 mt-3 leading-relaxed pr-4 animate-fade-up">{a}</p>
                </details>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white border border-violet-200 rounded-2xl p-7 sm:p-8 shadow-xs">
              <h2 className="text-xl font-bold text-zinc-950">
                {lang === 'fil' ? 'Makipag-ugnayan sa Project Team' : 'Contact the Project Lead'}
              </h2>
              <p className="text-sm text-zinc-700 mt-2 leading-relaxed">
                {lang === 'fil'
                  ? 'Binuo ito bilang maagang prototype para sa Sta. Mesa stray reporting. Mag-email kung may feedback o nais makipagtulungan.'
                  : 'Testing the prototype or interested in local rescue collaboration in Sta. Mesa? Reach the developer directly.'}
              </p>

              <div className="mt-6 space-y-5 text-sm">
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-violet-800 mt-1 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-zinc-700">
                      {lang === 'fil' ? 'Direktang Email' : 'Direct Email'}
                    </div>
                    <a
                      href={`mailto:${SITE.email}`}
                      className="font-bold text-zinc-950 hover:text-violet-800 transition-colors break-all"
                    >
                      {SITE.email}
                    </a>
                  </div>
                </div>

                {SITE.facebookUrl && (
                  <div className="flex items-start gap-3">
                    <ExternalLink className="w-4 h-4 text-violet-800 mt-1 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-zinc-700">Facebook Page</div>
                      <a
                        href={SITE.facebookUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-bold text-zinc-950 hover:text-violet-800 transition-colors"
                      >
                        Pawhaven Community Page
                      </a>
                    </div>
                  </div>
                )}

                {SITE.hotline && (
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-violet-800 mt-1 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-zinc-700">Coordinator Line</div>
                      <a
                        href={`tel:${SITE.hotline.replace(/\s+/g, '')}`}
                        className="font-bold text-zinc-950 hover:text-violet-800 transition-colors"
                      >
                        {SITE.hotline}
                      </a>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-violet-800 mt-1 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-zinc-700">Pilot Area</div>
                    <div className="font-bold text-zinc-950">{SITE.address}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mid-Bottom Action CTA Band */}
      <section className="py-12 bg-linear-to-r from-[#2E1656] via-[#45207B] to-[#5B2B9E] text-white border-t border-violet-900/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {lang === 'fil'
                ? 'May nakita ka bang ligaw na hayop ngayon?'
                : 'Spotted a stray animal right now?'}
            </h2>
            <p className="text-sm sm:text-base text-violet-100 mt-1.5">
              {lang === 'fil'
                ? 'Isumite ang eksaktong lokasyon upang masuri ng staff at masundan mo ang update.'
                : 'Log the location in under two minutes so staff can review the sighting and notify you.'}
            </p>
          </div>
          <a
            href="#report"
            className="group inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-amber-400 hover:bg-amber-300 text-stone-950 text-sm font-bold rounded-xl transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <span>{lang === 'fil' ? 'Mag-ulat ng Hayop' : 'Report a Stray Animal'}</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </a>
        </div>
      </section>

      {/* Footer with Real Contact Point and Quiet Staff Entry */}
      <footer className="bg-[#160E24] text-zinc-200 border-t border-violet-950">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-8 text-sm pb-12 border-b border-violet-900/60">
            <div className="sm:col-span-2 space-y-3">
              <div className="text-2xl font-bold text-white tracking-tight">{SITE.name}</div>
              <p className="text-sm text-zinc-300 leading-relaxed max-w-md">
                {lang === 'fil'
                  ? 'Isang student-led prototype mula sa Sta. Mesa, Manila para sa mas maayos na pag-uulat ng ligaw na hayop at live na abiso.'
                  : 'An early-stage community stray reporting prototype developed by a BSIT student in Sta. Mesa, Manila to organize sightings and status updates.'}
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold text-amber-300 tracking-wide">
                {lang === 'fil' ? 'Nabigasyon' : 'Navigation'}
              </h3>
              <ul className="space-y-2.5 text-zinc-300">
                <li>
                  <a href="#report" className="hover:text-white transition-colors">
                    {lang === 'fil' ? 'Mag-ulat ng Hayop' : 'Report a Stray Animal'}
                  </a>
                </li>
                <li>
                  <a href="#how" className="hover:text-white transition-colors">
                    {lang === 'fil' ? 'Paano Gumagana' : 'How It Works'}
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-white transition-colors">
                    {lang === 'fil' ? 'Mga Tanong' : 'FAQ'}
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold text-amber-300 tracking-wide">
                {lang === 'fil' ? 'Kontak' : 'Contact'}
              </h3>
              <ul className="space-y-2.5 text-zinc-300">
                <li>
                  <a href={`mailto:${SITE.email}`} className="hover:text-white transition-colors break-all">
                    {SITE.email}
                  </a>
                </li>
                {SITE.facebookUrl && (
                  <li>
                    <a
                      href={SITE.facebookUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-white transition-colors"
                    >
                      Facebook Page
                    </a>
                  </li>
                )}
                <li className="text-zinc-300">{SITE.address}</li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-300">
            <p>
              © 2026 {SITE.name} Prototype.{' '}
              {lang === 'fil'
                ? 'Hindi ito kapalit ng agarang serbisyong beterinaryo.'
                : 'For badly injured animals, contact a vet right away.'}
            </p>
            <div className="flex items-center gap-5">
              <Link href="/admin" className="text-zinc-400 hover:text-zinc-200 transition-colors">
                {lang === 'fil' ? 'Access ng Staff' : 'Staff Access'}
              </Link>
              <a
                href="#top"
                className="inline-flex items-center gap-1.5 text-zinc-200 hover:text-white transition-colors"
              >
                <span>{lang === 'fil' ? 'Bumalik sa itaas' : 'Back to top'}</span>
                <ArrowUp className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}

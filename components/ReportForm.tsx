'use client';

import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { AlertTriangle, CheckCircle2, Copy } from 'lucide-react';
import { db } from '@/lib/firebase';
import { makeDemoAccountId, newTrackingCode, resizeImage, validContact } from '@/lib/utils';
import { useAccount } from './AccountProvider';
import { useLanguage } from './LanguageProvider';
import MapPicker from './MapPicker';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';

const YN_OPTIONS = ['Not sure', 'Yes', 'No'] as const;
const URGENCY_OPTIONS = ['Emergency', 'Needs help soon', 'Not urgent'] as const;

export default function ReportForm() {
  const { activeAccount, addTrackedCode, signInWithDemo } = useAccount();
  const { lang } = useLanguage();

  const [species, setSpecies] = useState('Dog');
  const [animalCount, setAnimalCount] = useState('1');
  const [urgency, setUrgency] = useState<'Emergency' | 'Needs help soon' | 'Not urgent'>('Needs help soon');
  const [injured, setInjured] = useState<'Yes' | 'No' | 'Not sure'>('Not sure');
  const [stillThere, setStillThere] = useState<'Yes' | 'No' | 'Not sure'>('Not sure');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');

  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');

  const [reporterName, setReporterName] = useState(activeAccount?.name || '');
  const [contact, setContact] = useState(activeAccount?.email || '');
  const [confirmed, setConfirmed] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submittedCode, setSubmittedCode] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (activeAccount) {
      if (!reporterName) setReporterName(activeAccount.name);
      if (!contact) setContact(activeAccount.email);
    }
  }, [activeAccount?.id]);

  const handlePhotoChange = (file: File | null) => {
    setPhotoFile(file);
    if (file) {
      setPhotoPreview(URL.createObjectURL(file));
    } else {
      setPhotoPreview('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (description.trim().length < 10) {
      setError(
        lang === 'fil'
          ? 'Pakilarawan ang hayop at sitwasyon sa kahit 10 letra.'
          : 'Please describe the animal and situation in at least 10 characters.',
      );
      return;
    }
    if (address.trim().length < 3) {
      setError(
        lang === 'fil'
          ? 'Ilagay ang street, barangay, o gamitin ang GPS pin.'
          : 'Enter the street, barangay, or pin the location.',
      );
      return;
    }
    if (!validContact(contact)) {
      setError(
        lang === 'fil'
          ? 'Maglagay ng wastong phone number o email address.'
          : 'Enter a valid phone number or email address.',
      );
      return;
    }
    if (!confirmed) {
      setError(
        lang === 'fil'
          ? 'Pakikumpirma ang katumpakan ng ulat at pahintulot bago ipadala.'
          : 'Please confirm accuracy and contact permission before sending.',
      );
      return;
    }

    setBusy(true);
    try {
      let acctId = activeAccount?.id || '';
      let acctType: 'google' | 'demo' = activeAccount?.type || 'demo';
      let acctName = activeAccount?.name || reporterName.trim() || 'Community Reporter';
      let acctEmail = activeAccount?.email || '';

      if (!activeAccount) {
        const guestEmail = contact.includes('@')
          ? contact.trim().toLowerCase()
          : `${(reporterName.trim() || 'reporter').toLowerCase().replace(/[^a-z0-9]+/g, '.')}@guest.pawhaven.local`;
        acctId = makeDemoAccountId(guestEmail);
        acctType = 'demo';
        acctEmail = guestEmail;
        await signInWithDemo(acctName, guestEmail);
      }

      const photoData = await resizeImage(photoFile, 720);
      const code = newTrackingCode('RP');
      const fullAddress = (address.trim() + (landmark.trim() ? ` (Landmark: ${landmark.trim()})` : '')).slice(0, 400);

      const batch = writeBatch(db);
      const reportRef = doc(db, 'reports', code);
      const trackRef = doc(db, 'tracking', code);

      batch.set(reportRef, {
        code,
        accountId: acctId,
        accountType: acctType,
        accountName: acctName.slice(0, 80),
        accountEmail: acctEmail.slice(0, 120),
        reporterName: reporterName.trim().slice(0, 80),
        contact: contact.trim().slice(0, 120),
        species: species.slice(0, 30),
        animalCount: Math.min(99, Math.max(1, Math.round(Number(animalCount) || 1))),
        urgency,
        injured,
        stillThere,
        description: description.trim().slice(0, 2000),
        address: fullAddress,
        lat: loc ? loc.lat : null,
        lng: loc ? loc.lng : null,
        photo: photoData || '',
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(trackRef, {
        code,
        kind: 'report',
        label: `${species} · ${urgency}`.slice(0, 80),
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      addTrackedCode(code);
      setSubmittedCode(code);
      setDescription('');
      setAddress('');
      setLandmark('');
      setPhotoFile(null);
      setPhotoPreview('');
      setLoc(null);
      setConfirmed(false);
    } catch (err) {
      setError(
        lang === 'fil'
          ? 'Hindi naipadala ang ulat. Pakisubukan muli.'
          : 'Could not send report. Please try again.',
      );
      handleFirestoreError(err, OperationType.WRITE, 'reports');
    } finally {
      setBusy(false);
    }
  };

  const safetyTips =
    lang === 'fil'
      ? [
          ['01. Dumistansya nang ligtas', 'Maaaring mangagat ang takot o sugatang hayop. Huwag silang habulin o sukorin.'],
          ['02. Kunan ng mabilisang larawan', 'Makatutulong ang malinaw na larawan upang malaman ng team ang kondisyon.'],
          ['03. Maglagay ng landmark', 'Ang pangalan ng kalye, tindahan, o GPS pin ay nagpapabilis ng paghahanap.'],
        ]
      : [
          ['01. Keep a safe distance', 'Frightened or injured animals may bite defensively. Do not chase or corner them.'],
          ['02. Take a quick photo', 'A clear photo from a safe distance helps staff check visible injuries before responding.'],
          ['03. Pin exact landmarks', 'A street name, nearby store, or GPS pin helps reviewers locate the exact spot fast.'],
        ];

  const urgencyLabel = (opt: typeof URGENCY_OPTIONS[number]) => {
    if (lang !== 'fil') return opt;
    if (opt === 'Emergency') return 'Matindi / Agaran';
    if (opt === 'Needs help soon') return 'Kailangan ng tulong';
    return 'Hindi apurahan';
  };

  const ynLabel = (opt: typeof YN_OPTIONS[number]) => {
    if (lang !== 'fil') return opt;
    if (opt === 'Yes') return 'Oo';
    if (opt === 'No') return 'Hindi';
    return 'Hindi sigurado';
  };

  return (
    <section id="report" className="py-16 sm:py-24 bg-[#ECE7F4] border-t border-violet-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid lg:grid-cols-12 gap-8 items-start mb-10">
          <div className="lg:col-span-6">
            <p className="text-xs font-bold tracking-wide text-violet-900">
              {lang === 'fil' ? 'Pag-uulat ng Ligaw na Hayop' : 'Stray Reporting Form'}
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight mt-2">
              {lang === 'fil' ? 'Mag-ulat ng Hayop na Nangangailangan' : 'Report a Stray Animal in Need'}
            </h2>
            <p className="text-zinc-800 mt-3 leading-relaxed">
              {lang === 'fil'
                ? 'Ipadala ang lokasyon, kalagayan, at larawan sa loob ng dalawang minuto. Makikita mo ang update sa bell icon kapag nasuri na ng staff.'
                : 'Share the location, condition, and a photo in under two minutes. You will see updates in the notification bell as staff review your report.'}
            </p>

            <div className="mt-4 p-3.5 rounded-xl bg-amber-100 border border-amber-400 text-amber-950 flex items-start gap-2.5 text-xs sm:text-sm font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
              <span>
                {lang === 'fil'
                  ? 'Para sa malubhang sugatang hayop, makipag-ugnayan agad sa beterinaryo. Hindi ito emergency hotline.'
                  : "For badly injured animals, contact a vet right away. This isn't an emergency line."}
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 grid sm:grid-cols-3 gap-4 bg-white border border-violet-200 rounded-xl p-5 shadow-xs">
            {safetyTips.map(([title, body]) => (
              <div key={title}>
                <h3 className="text-xs font-bold text-zinc-950">{title}</h3>
                <p className="text-xs text-zinc-700 mt-1 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>

        {submittedCode ? (
          <div className="animate-fade-up bg-white border-2 border-violet-700 rounded-2xl p-8 max-w-2xl shadow-sm">
            <CheckCircle2 className="w-11 h-11 text-violet-800 mb-3" />
            <h3 className="text-xl font-bold text-zinc-950">
              {lang === 'fil' ? 'Natanggap ang Iyong Ulat' : 'Report Logged for Staff Review'}
            </h3>
            <p className="text-sm text-zinc-800 mt-2">
              {lang === 'fil'
                ? 'Naidagdag na ang code na ito sa iyong notification bell sa itaas:'
                : 'Your report reference is now active in your notification bell at the top of the page:'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="font-mono text-2xl font-bold text-zinc-950 tracking-wider">
                {submittedCode}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(submittedCode);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-violet-50 border border-violet-200 hover:bg-violet-100 text-violet-950 rounded-md transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? (lang === 'fil' ? 'Nakopya' : 'Copied') : lang === 'fil' ? 'Kopyahin' : 'Copy Code'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSubmittedCode('')}
              className="mt-6 px-5 py-2.5 bg-violet-800 hover:bg-violet-900 text-white text-sm font-semibold rounded-lg transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
            >
              {lang === 'fil' ? 'Magpadala ng Isa Pang Ulat' : 'Send Another Report'}
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-white border border-violet-200 rounded-2xl p-5 sm:p-8 space-y-8 shadow-sm"
          >
            <div className="grid lg:grid-cols-2 gap-8">
              {/* Column 1: Animal Condition */}
              <div className="space-y-4">
                <h3 className="text-base font-bold text-zinc-950 pb-2 border-b border-violet-100">
                  {lang === 'fil' ? '01. Detalye ng Hayop at Kalagayan' : '01. Animal Details & Urgency'}
                </h3>

                <div>
                  <label className="block text-xs font-semibold text-zinc-900 mb-1.5">
                    {lang === 'fil' ? 'Antas ng Pagka-apurahan *' : 'Urgency Level *'}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {URGENCY_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setUrgency(opt)}
                        className={`px-2.5 py-2.5 text-xs font-bold rounded-lg border transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                          urgency === opt
                            ? opt === 'Emergency'
                              ? 'bg-red-700 border-red-700 text-white'
                              : 'bg-violet-900 border-violet-900 text-white'
                            : 'bg-[#FAF8FD] border-zinc-400 text-zinc-900 hover:bg-violet-50'
                        }`}
                      >
                        {urgencyLabel(opt)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-900 mb-1">
                      {lang === 'fil' ? 'Uri ng Hayop *' : 'Animal Type *'}
                    </label>
                    <select
                      value={species}
                      onChange={(e) => setSpecies(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-zinc-400 rounded-lg bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-violet-700"
                    >
                      <option value="Dog">{lang === 'fil' ? 'Aso' : 'Dog'}</option>
                      <option value="Cat">{lang === 'fil' ? 'Pusa' : 'Cat'}</option>
                      <option value="Other">{lang === 'fil' ? 'Iba pa' : 'Other'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-900 mb-1">
                      {lang === 'fil' ? 'Ilan Sila? *' : 'How Many *'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={animalCount}
                      onChange={(e) => setAnimalCount(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-zinc-400 rounded-lg bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-violet-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-900 mb-1">
                      {lang === 'fil' ? 'May Sugat Ba?' : 'Visibly Injured?'}
                    </label>
                    <select
                      value={injured}
                      onChange={(e) => setInjured(e.target.value as typeof injured)}
                      className="w-full px-3 py-2 text-sm border border-zinc-400 rounded-lg bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-violet-700"
                    >
                      {YN_OPTIONS.map((o) => (
                        <option key={o} value={o}>
                          {ynLabel(o)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-900 mb-1">
                      {lang === 'fil' ? 'Nandoon Pa Ba?' : 'Still at Location?'}
                    </label>
                    <select
                      value={stillThere}
                      onChange={(e) => setStillThere(e.target.value as typeof stillThere)}
                      className="w-full px-3 py-2 text-sm border border-zinc-400 rounded-lg bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-violet-700"
                    >
                      {YN_OPTIONS.map((o) => (
                        <option key={o} value={o}>
                          {ynLabel(o)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-900 mb-1">
                    {lang === 'fil' ? 'Sitwasyon at Itsura *' : 'Situation & Appearance *'}
                  </label>
                  <textarea
                    rows={4}
                    maxLength={2000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={
                      lang === 'fil'
                        ? 'Ilarawan ang kulay, palatandaan, sugat, o kilos ng hayop.'
                        : 'Describe any visible injuries, coat color, collar, or behavior.'
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-400 rounded-lg bg-white text-zinc-900 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-700"
                  />
                  <div className="text-right text-[11px] font-medium text-zinc-700 tabular-nums mt-1">
                    {description.length}/2000
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-900 mb-1">
                    {lang === 'fil' ? 'Larawan (Opsyonal)' : 'Photo (Optional)'}
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoChange(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-zinc-800 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-violet-300 file:text-xs file:font-semibold file:bg-violet-50 file:text-violet-950 hover:file:bg-violet-100 file:transition-colors"
                  />
                  {photoPreview && (
                    <img
                      src={photoPreview}
                      alt="Selected report preview"
                      className="mt-3 h-36 w-full object-cover rounded-lg border border-violet-200 animate-fade-up"
                    />
                  )}
                </div>
              </div>

              {/* Column 2: Location & Contact */}
              <div className="space-y-4">
                <h3 className="text-base font-bold text-zinc-950 pb-2 border-b border-violet-100">
                  {lang === 'fil' ? '02. Eksaktong Lokasyon' : '02. Where Did You See Them?'}
                </h3>

                <MapPicker
                  onPick={(p) => {
                    setLoc({ lat: p.lat, lng: p.lng });
                    if (p.address) setAddress(p.address);
                  }}
                />

                <div>
                  <label className="block text-xs font-semibold text-zinc-900 mb-1">
                    {lang === 'fil' ? 'Kalye / Barangay / Address *' : 'Street / Barangay / Address *'}
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. Pureza St, Brgy 628, Sta. Mesa, Manila"
                    className="w-full px-3 py-2 text-sm border border-zinc-400 rounded-lg bg-white text-zinc-900 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-900 mb-1">
                    {lang === 'fil' ? 'Malapit na Landmark o Direksyon' : 'Nearby Landmark or Directions'}
                  </label>
                  <input
                    type="text"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder={
                      lang === 'fil'
                        ? 'hal. katabi ng tindahan, sa ilalim ng footbridge'
                        : 'e.g. beside the sari-sari store, near footbridge'
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-400 rounded-lg bg-white text-zinc-900 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-700"
                  />
                </div>

                {loc && (
                  <p className="text-xs text-violet-900 font-semibold font-mono">
                    GPS pinned: {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
                  </p>
                )}

                <h3 className="text-base font-bold text-zinc-950 pt-2 pb-2 border-b border-violet-100">
                  {lang === 'fil' ? '03. Iyong Impormasyon at Pahintulot' : '03. Your Contact & Permission'}
                </h3>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-900 mb-1">
                      {lang === 'fil' ? 'Iyong Pangalan' : 'Your Name'}
                    </label>
                    <input
                      type="text"
                      value={reporterName}
                      onChange={(e) => setReporterName(e.target.value)}
                      placeholder={lang === 'fil' ? 'Opsyonal' : 'Optional'}
                      className="w-full px-3 py-2 text-sm border border-zinc-400 rounded-lg bg-white text-zinc-900 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-900 mb-1">
                      {lang === 'fil' ? 'Phone o Email *' : 'Phone or Email *'}
                    </label>
                    <input
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="09XX XXX XXXX or email"
                      className="w-full px-3 py-2 text-sm border border-zinc-400 rounded-lg bg-white text-zinc-900 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-700"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs font-medium text-zinc-800 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="mt-0.5 rounded border-zinc-400 text-violet-800 focus:ring-violet-700"
                  />
                  <span>
                    {lang === 'fil'
                      ? 'Kinukumpirma kong totoo ang ulat na ito at pinapayagan ko ang team na kontakin ako para sa beripikasyon. *'
                      : 'I confirm this report is accurate and allow staff to contact me to verify details. *'}
                  </span>
                </label>
              </div>
            </div>

            {error && <p className="text-sm text-red-700 font-semibold">{error}</p>}

            <div className="pt-4 border-t border-violet-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs font-medium text-zinc-800">
                {lang === 'fil'
                  ? 'Susuriin muna ng staff ang ulat. Tingnan ang bell icon sa itaas para sa mga update.'
                  : 'Staff review every report manually. Watch the bell icon at the top for live updates.'}
              </p>
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-3.5 bg-violet-800 hover:bg-violet-900 text-white text-sm font-bold rounded-lg transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {busy
                  ? lang === 'fil'
                    ? 'Ipinapadala...'
                    : 'Sending Report...'
                  : lang === 'fil'
                    ? 'Ipadala ang Ulat'
                    : 'Send Rescue Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

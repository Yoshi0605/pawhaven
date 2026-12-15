'use client';

import React, { useEffect } from 'react';
import { FileCheck2, Lock, Scale, ShieldAlert, X } from 'lucide-react';

export type PolicyKey = 'privacy' | 'welfare' | 'rabies' | 'screening';

interface PolicyDetail {
  title: string;
  statute: string;
  summary: string;
  points: string[];
}

const POLICIES: Record<PolicyKey, PolicyDetail> = {
  privacy: {
    title: 'Data Privacy Policy',
    statute: 'RA 10173 (Data Privacy Act of 2012)',
    summary:
      'Personal details submitted through rescue reports or adoption applications are used strictly for coordination, veterinary compliance, and welfare screening.',
    points: [
      'Contact numbers, email addresses, and home readiness answers are restricted to authorized coordinators and Super Admin.',
      'Public case tracking displays only case code, species, and progress status with zero personal identifiers.',
      'Verified Google users can request record access, correction, or deletion anytime in the Policies & Privacy section.',
    ],
  },
  welfare: {
    title: 'Permanent Custody & Welfare Commitment',
    statute: 'RA 8485 / RA 10631 (Animal Welfare Act)',
    summary:
      'Permanent adoption transfers lifelong legal and ethical responsibility for humane shelter, nutrition, and veterinary care.',
    points: [
      'Adopted animals must be provided safe indoor or secured housing, clean water, daily nutrition, and timely medical care.',
      'Abandonment, neglect, physical cruelty, or unauthorized transfer to third parties is prohibited.',
      'Temporary fostering is not offered; every placement is permanent or retained under lifelong sanctuary care.',
    ],
  },
  rabies: {
    title: 'Anti-Rabies & Containment Responsibility',
    statute: 'RA 9482 (Anti-Rabies Act of 2007)',
    summary:
      'Adopters agree to maintain updated vaccinations and safe household containment to protect both the animal and neighborhood.',
    points: [
      'Keep anti-rabies immunization current annually with a licensed veterinarian.',
      'Use secure leashes in public spaces and prevent unsupervised roaming outside your property.',
      'Cooperate with veterinary observation and reporting duties if a bite or scratch incident ever occurs.',
    ],
  },
  screening: {
    title: 'Manual Adoption Screening Policy',
    statute: 'Human Coordinator Review Standard',
    summary:
      'Applications are reviewed manually by shelter coordinators to verify household readiness and safety before approval.',
    points: [
      'No automated software or AI system approves or rejects adoption applicants.',
      'Coordinators conduct an interview and verify home conditions, fencing, and daily routine.',
      'Final placement approval is issued by authorized leadership with audit logging.',
    ],
  },
};

const POLICY_ICON: Record<PolicyKey, typeof Lock> = {
  privacy: Lock,
  welfare: Scale,
  rabies: ShieldAlert,
  screening: FileCheck2,
};

export default function PolicyModal({
  policyKey,
  onClose,
}: {
  policyKey: PolicyKey | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!policyKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [policyKey, onClose]);

  if (!policyKey) return null;

  const policy = POLICIES[policyKey];
  const Icon = POLICY_ICON[policyKey];

  const handleGoToPolicies = () => {
    onClose();
    setTimeout(() => {
      document.getElementById('policies')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  return (
    <div
      className="fixed inset-0 z-60 bg-[#23332C]/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={policy.title}
        className="animate-sheet-in w-full max-w-lg bg-white border border-[#E3E1DA] rounded-2xl shadow-2xl p-6 relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close policy details"
          className="absolute top-4 right-4 p-2 text-[#54625B] hover:text-[#23332C] rounded-lg cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold text-[#3E6F58]">
          <Icon className="w-4 h-4 shrink-0" />
          <span>{policy.statute}</span>
        </div>

        <h3 className="text-xl font-semibold text-[#23332C] mt-1.5 pr-8">{policy.title}</h3>
        <p className="text-sm text-[#54625B] mt-2 leading-relaxed">{policy.summary}</p>

        <ul className="mt-4 space-y-2.5 text-xs sm:text-sm text-[#23332C] bg-[#FAF8F4] border border-[#E3E1DA] rounded-xl p-4">
          {policy.points.map((point) => (
            <li key={point} className="flex items-start gap-2 leading-relaxed">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3E6F58] shrink-0 mt-2" />
              <span>{point}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleGoToPolicies}
            className="text-xs font-semibold text-[#3E6F58] hover:underline cursor-pointer"
          >
            View full Governance &amp; Privacy section
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#3E6F58] hover:bg-[#315946] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Back to Form
          </button>
        </div>
      </div>
    </div>
  );
}

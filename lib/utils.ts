import type {
  AdoptionStatus,
  CareStage,
  OpsRole,
  ReportStatus,
  ReportUrgency,
} from './types';

const rawHotline = (process.env.NEXT_PUBLIC_HOTLINE || '').trim();
const hotlineDigits = rawHotline.replace(/\D/g, '');
const rawEmail = (process.env.NEXT_PUBLIC_EMAIL || '').trim();

const PLACEHOLDER_HOTLINE_DIGITS = new Set(['02123456', '09170000000', '09000000000']);
const PLACEHOLDER_EMAILS = new Set(['pawhaven@gmail.com', 'hello@pawhaven.ph']);

export const SITE = {
  name: 'Pawhaven',
  tagline: 'Personal Animal Welfare, Rescue Coordination & Sanctuary Initiative',
  hotline: !hotlineDigits || PLACEHOLDER_HOTLINE_DIGITS.has(hotlineDigits) ? '' : rawHotline,
  email: !rawEmail || PLACEHOLDER_EMAILS.has(rawEmail.toLowerCase()) ? 'jhonrouvickatienza@gmail.com' : rawEmail,
  facebookUrl: (process.env.NEXT_PUBLIC_FACEBOOK_URL || '').trim(),
};

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function newTrackingCode(prefix: 'RP' | 'AD'): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return `${prefix}-${code}`;
}

export function validContact(v: string): boolean {
  const s = String(v || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) || /^\+?[\d\s-]{7,16}$/.test(s);
}

export function validEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());
}

export function makeEmergencyGuestId(seed?: string): string {
  const clean = String(seed || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '_')
    .slice(0, 60);
  const rand = Math.random().toString(36).slice(2, 10);
  return `guest_${clean || 'field'}_${rand}`.slice(0, 120);
}

export function capitalizeWords(s: string): string {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

export function resizeImage(file: File | null | undefined, max = 720): Promise<string> {
  return new Promise((resolve) => {
    if (!file || !(file instanceof File) || file.size === 0) {
      resolve('');
      return;
    }
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * k));
      canvas.height = Math.max(1, Math.round(img.height * k));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      } else {
        resolve('');
      }
      URL.revokeObjectURL(objUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve('');
    };
    img.src = objUrl;
  });
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  try {
    if (
      typeof ts === 'object' &&
      ts !== null &&
      'toDate' in ts &&
      typeof (ts as { toDate: () => Date }).toDate === 'function'
    ) {
      return (ts as { toDate: () => Date }).toDate().toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    const d = new Date(String(ts));
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  } catch {
    // ignore
  }
  return 'Just now';
}

export const CARE_STAGE_META: Record<CareStage, { label: string; tone: string }> = {
  intake: { label: 'Intake Assessment', tone: 'text-[#8E5838] border-[#E7D4C5] bg-[#FBF4EE]' },
  rehabilitation: { label: 'Medical Rehabilitation', tone: 'text-[#395D75] border-[#CBDBE6] bg-[#F1F6FA]' },
  available: { label: 'Ready for Permanent Home', tone: 'text-[#2E5945] border-[#C9DDD0] bg-[#EEF5F0]' },
  pending_adoption: { label: 'Adoption Screening Active', tone: 'text-[#8E5838] border-[#E7D4C5] bg-[#FBF4EE]' },
  adopted: { label: 'Permanently Rehomed', tone: 'text-[#54625B] border-[#DDDAD2] bg-[#F4F2EC]' },
  sanctuary: { label: 'Lifelong Sanctuary Resident', tone: 'text-[#2E5945] border-[#C9DDD0] bg-[#EEF5F0]' },
};

export const REPORT_STATUS_META: Record<ReportStatus, { label: string; description: string; dot: string }> = {
  new: {
    label: 'Received',
    description: 'Report logged and queued for manual coordinator verification.',
    dot: 'bg-[#C48252]',
  },
  verified: {
    label: 'Verified',
    description: 'Location and urgency confirmed by intake coordinator.',
    dot: 'bg-[#4E7A96]',
  },
  dispatched: {
    label: 'Team Dispatched',
    description: 'Rescue volunteer en route to the pinned GPS coordinates.',
    dot: 'bg-[#3E6F58]',
  },
  rescued: {
    label: 'Safely Rescued',
    description: 'Animal retrieved and transferred to shelter or vet intake.',
    dot: 'bg-[#2E5945]',
  },
  closed: {
    label: 'Case Closed',
    description: 'Incident documented and finalized in registry.',
    dot: 'bg-[#7A847E]',
  },
};

export const ADOPTION_STATUS_META: Record<AdoptionStatus, { label: string; description: string; dot: string }> = {
  pending: {
    label: 'Submitted',
    description: 'Application received; waiting for coordinator review.',
    dot: 'bg-[#C48252]',
  },
  screening: {
    label: 'Home & Care Screening',
    description: 'Coordinator conducting household interview and readiness verification.',
    dot: 'bg-[#4E7A96]',
  },
  approved: {
    label: 'Approved',
    description: 'Permanent adoption approved by leadership.',
    dot: 'bg-[#2E5945]',
  },
  rejected: {
    label: 'Declined',
    description: 'Application not approved for this placement.',
    dot: 'bg-[#A44343]',
  },
};

export const URGENCY_META: Record<ReportUrgency, { label: string; accent: string }> = {
  Emergency: { label: 'Emergency', accent: 'text-[#923B3B] border-[#E8C8C8] bg-[#FCF2F2]' },
  Urgent: { label: 'Urgent', accent: 'text-[#8E5838] border-[#E7D4C5] bg-[#FBF4EE]' },
  Standard: { label: 'Standard', accent: 'text-[#54625B] border-[#DDDAD2] bg-[#F4F2EC]' },
};

export const OPS_ROLE_LABELS: Record<OpsRole, string> = {
  super_admin: 'Super Admin',
  staff: 'Shelter Staff',
  vet: 'Veterinarian',
};

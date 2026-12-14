const rawHotline = (process.env.NEXT_PUBLIC_HOTLINE || '').trim();
const hotlineDigits = rawHotline.replace(/\D/g, '');
const rawEmail = (process.env.NEXT_PUBLIC_EMAIL || '').trim();
const rawAddress = (process.env.NEXT_PUBLIC_ADDRESS || '').trim();

const PLACEHOLDER_HOTLINE_DIGITS = new Set(['02123456', '09170000000', '09000000000']);
const PLACEHOLDER_EMAILS = new Set(['pawhaven@gmail.com', 'hello@pawhaven.ph']);
const PLACEHOLDER_ADDRESSES = new Set(['Taguig City', 'Metro Manila Rescue Hub']);

export const SITE = {
  name: 'Pawhaven',
  hotline: !hotlineDigits || PLACEHOLDER_HOTLINE_DIGITS.has(hotlineDigits) ? '' : rawHotline,
  email: !rawEmail || PLACEHOLDER_EMAILS.has(rawEmail.toLowerCase()) ? 'jhonrouvickatienza@gmail.com' : rawEmail,
  facebookUrl: (process.env.NEXT_PUBLIC_FACEBOOK_URL || '').trim(),
  address: !rawAddress || PLACEHOLDER_ADDRESSES.has(rawAddress) ? 'Sta. Mesa, Manila (Pilot Area)' : rawAddress,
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

export function makeDemoAccountId(email: string): string {
  const clean = String(email || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '_')
    .slice(0, 80);
  return `demo_${clean || 'guest'}`;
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
    if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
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

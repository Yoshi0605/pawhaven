import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

const g = globalThis as unknown as {
  _adminSecret?: Buffer;
  _claimedAdminHash?: { salt: string; hash: string };
  _adminLoginFails?: Map<string, { n: number; t: number }>;
};

const SESSION_SECRET = g._adminSecret || (g._adminSecret = crypto.randomBytes(32));
const FAILS = g._adminLoginFails || (g._adminLoginFails = new Map());
const WINDOW_MS = 15 * 60 * 1000;

function sha256(val: string): Buffer {
  return crypto.createHash('sha256').update(val).digest();
}

function hashWithSalt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function signToken(exp: number): string {
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyBearer(authHeader: string | null): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { exp: number; role: string };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  const configured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
  const claimed = Boolean(g._claimedAdminHash);
  const authenticated = verifyBearer(req.headers.get('authorization'));
  return NextResponse.json({
    authenticated,
    needsSetup: !configured && !claimed,
    configured,
  });
}

export async function POST(req: NextRequest) {
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const failInfo = FAILS.get(ip) || { n: 0, t: 0 };
  if (failInfo.n >= 5 && Date.now() - failInfo.t < WINDOW_MS) {
    return NextResponse.json({ error: 'Too many failed attempts. Try again in 15 minutes.' }, { status: 429 });
  }

  let body: { password?: string; action?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const password = String(body.password || '');
  const envPassword = process.env.ADMIN_PASSWORD?.trim() || '';

  // First-run setup claim if ADMIN_PASSWORD is not configured in environment
  if (!envPassword && !g._claimedAdminHash) {
    if (password.length < 8) {
      return NextResponse.json({ error: 'Choose an admin password with at least 8 characters.' }, { status: 400 });
    }
    const salt = crypto.randomBytes(16).toString('hex');
    g._claimedAdminHash = { salt, hash: hashWithSalt(password, salt) };
    FAILS.delete(ip);
    return NextResponse.json({ ok: true, token: signToken(Date.now() + 8 * 60 * 60 * 1000) });
  }

  let valid = false;
  if (envPassword) {
    valid = crypto.timingSafeEqual(sha256(password), sha256(envPassword));
  } else if (g._claimedAdminHash) {
    const candidate = Buffer.from(hashWithSalt(password, g._claimedAdminHash.salt), 'hex');
    const stored = Buffer.from(g._claimedAdminHash.hash, 'hex');
    valid = candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored);
  }

  if (!valid) {
    FAILS.set(ip, { n: (Date.now() - failInfo.t > WINDOW_MS ? 0 : failInfo.n) + 1, t: Date.now() });
    return NextResponse.json({ error: 'Incorrect admin password.' }, { status: 401 });
  }

  FAILS.delete(ip);
  return NextResponse.json({ ok: true, token: signToken(Date.now() + 8 * 60 * 60 * 1000) });
}

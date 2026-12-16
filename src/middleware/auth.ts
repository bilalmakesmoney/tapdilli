import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export interface AuthUser {
  uid: string;
  email: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
  userRole?: string;
}

const DEFAULT_ADMIN_EMAIL = 'mb7899011@gmail.com';
const ADMIN_CREDENTIAL_UID = '__admin_password_hash__';
const ADMIN_TOKEN_PREFIX = 'admin.';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const FALLBACK_SIGNING_KEY = crypto.randomBytes(32).toString('hex');

const AUTH_WINDOW_MS = 15 * 60 * 1000;
const MAX_AUTH_FAILURES = 10;
const authFailuresByIp = new Map<string, { count: number; resetAt: number }>();

interface AdminTokenPayload {
  uid: string;
  email: string;
  exp: number;
}

function getSigningKey(): string {
  return process.env['SESSION_SECRET']?.trim() || FALLBACK_SIGNING_KEY;
}

function getEnvAdminPassword(): string {
  return process.env['ADMIN_PASSWORD']?.trim() || '';
}

export function isEnvPasswordConfigured(): boolean {
  return Boolean(getEnvAdminPassword());
}

export function isConfiguredAdminEmail(email?: string): boolean {
  if (!email) return false;
  const configured = (process.env['ADMIN_EMAIL'] || DEFAULT_ADMIN_EMAIL)
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return configured.includes(email.trim().toLowerCase());
}

export function hashAdminPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyScryptPassword(candidate: string, stored: string): boolean {
  if (!candidate || !stored) return false;
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex || !/^[0-9a-f]+$/i.test(hashHex)) return false;

  const expected = Buffer.from(hashHex, 'hex');
  const derived = crypto.scryptSync(candidate, salt, 64);
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export async function getClaimedAdminCredential(): Promise<{
  email: string;
  hash: string;
} | null> {
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.uid, ADMIN_CREDENTIAL_UID))
    .limit(1);
  const row = rows[0];
  if (!row || !row.role.includes(':')) return null;
  return { email: row.email.trim().toLowerCase(), hash: row.role };
}

export async function needsAdminSetup(): Promise<boolean> {
  if (isEnvPasswordConfigured()) return false;
  const claimed = await getClaimedAdminCredential();
  return !claimed;
}

export async function claimInitialAdminPassword(
  email: string,
  password: string,
): Promise<{ ok: true; email: string } | { ok: false; status: number; error: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!isConfiguredAdminEmail(normalizedEmail)) {
    return {
      ok: false,
      status: 403,
      error: 'Only the configured admin email can initialize access.',
    };
  }
  if (isEnvPasswordConfigured()) {
    return {
      ok: false,
      status: 409,
      error: 'Admin password is already configured in environment settings.',
    };
  }
  if (password.length < 8 || password.length > 128) {
    return {
      ok: false,
      status: 400,
      error: 'Password must be between 8 and 128 characters.',
    };
  }

  const existing = await getClaimedAdminCredential();
  if (existing) {
    return {
      ok: false,
      status: 409,
      error: 'Admin password has already been configured.',
    };
  }

  const inserted = await db
    .insert(users)
    .values({
      uid: ADMIN_CREDENTIAL_UID,
      email: normalizedEmail,
      role: hashAdminPassword(password),
    })
    .onConflictDoNothing()
    .returning({ id: users.id });

  if (inserted.length === 0) {
    return {
      ok: false,
      status: 409,
      error: 'Admin password has already been configured.',
    };
  }

  return { ok: true, email: normalizedEmail };
}

export async function verifyAdminCredentials(
  email: string,
  password: string,
): Promise<boolean> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!isConfiguredAdminEmail(normalizedEmail) || !password) {
    return false;
  }

  const envPassword = getEnvAdminPassword();
  if (envPassword) {
    const a = crypto.createHash('sha256').update(envPassword, 'utf8').digest();
    const b = crypto.createHash('sha256').update(password, 'utf8').digest();
    return crypto.timingSafeEqual(a, b);
  }

  const claimed = await getClaimedAdminCredential();
  if (!claimed || !isConfiguredAdminEmail(claimed.email)) {
    return false;
  }
  if (claimed.email !== normalizedEmail) {
    return false;
  }
  return verifyScryptPassword(password, claimed.hash);
}

export function signAdminToken(email: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  const payload: AdminTokenPayload = {
    uid: `admin:${normalizedEmail}`,
    email: normalizedEmail,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');
  return `${ADMIN_TOKEN_PREFIX}${encoded}.${sig}`;
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  if (!token.startsWith(ADMIN_TOKEN_PREFIX)) {
    return null;
  }
  const body = token.slice(ADMIN_TOKEN_PREFIX.length);
  const parts = body.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as AdminTokenPayload;
    if (
      !parsed.exp ||
      Date.now() > parsed.exp ||
      !parsed.uid ||
      !isConfiguredAdminEmail(parsed.email)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isAuthRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = authFailuresByIp.get(ip);
  if (!entry) return false;
  if (now > entry.resetAt) {
    authFailuresByIp.delete(ip);
    return false;
  }
  return entry.count >= MAX_AUTH_FAILURES;
}

export function recordAuthFailure(ip: string): void {
  const now = Date.now();
  const existing = authFailuresByIp.get(ip);
  if (!existing || now > existing.resetAt) {
    authFailuresByIp.set(ip, { count: 1, resetAt: now + AUTH_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

export function clearAuthFailures(ip: string): void {
  authFailuresByIp.delete(ip);
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  const session = verifyAdminToken(token);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized: Invalid or expired admin session' });
    return;
  }

  const hasPasswordConfigured =
    isEnvPasswordConfigured() || Boolean(await getClaimedAdminCredential());
  if (!hasPasswordConfigured) {
    res.status(401).json({ error: 'Unauthorized: Admin credentials not initialized' });
    return;
  }

  req.user = {
    uid: session.uid,
    email: session.email,
  };
  next();
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.user || !isConfiguredAdminEmail(req.user.email)) {
    res.status(403).json({ error: 'Forbidden: Admin access required' });
    return;
  }

  req.userRole = 'admin';
  next();
};

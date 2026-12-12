<<<<<<< HEAD
import crypto from 'node:crypto';
=======
>>>>>>> 081256559e9dc241a6efa2ce9f5e237b5571577f
import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  userRole?: string;
}

const DEFAULT_ADMIN_EMAIL = 'mb7899011@gmail.com';
<<<<<<< HEAD
const LOCAL_TOKEN_PREFIX = 'local.';
const LOCAL_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const FALLBACK_SIGNING_KEY = crypto.randomBytes(32).toString('hex');

interface LocalAdminPayload {
  uid: string;
  email: string;
  exp: number;
}

function getSigningKey(): string {
  return process.env['SESSION_SECRET']?.trim() || FALLBACK_SIGNING_KEY;
}

function getLocalAdminPassword(): string {
  return process.env['ADMIN_PASSWORD']?.trim() || '';
}

export function isLocalAdminLoginEnabled(): boolean {
  return Boolean(getLocalAdminPassword());
}

export function verifyLocalAdminPassword(candidate: string): boolean {
  const configured = getLocalAdminPassword();
  if (!configured || !candidate) return false;
  const a = crypto.createHash('sha256').update(configured, 'utf8').digest();
  const b = crypto.createHash('sha256').update(candidate, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

export function signLocalAdminToken(email: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  const payload: LocalAdminPayload = {
    uid: `local-admin:${normalizedEmail}`,
    email: normalizedEmail,
    exp: Date.now() + LOCAL_SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');
  return `${LOCAL_TOKEN_PREFIX}${encoded}.${sig}`;
}

export function verifyLocalAdminToken(token: string): LocalAdminPayload | null {
  if (!isLocalAdminLoginEnabled() || !token.startsWith(LOCAL_TOKEN_PREFIX)) {
    return null;
  }
  const body = token.slice(LOCAL_TOKEN_PREFIX.length);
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
    ) as LocalAdminPayload;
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
=======
>>>>>>> 081256559e9dc241a6efa2ce9f5e237b5571577f

export function isConfiguredAdminEmail(email?: string): boolean {
  if (!email) return false;
  const configured = (process.env['ADMIN_EMAIL'] || DEFAULT_ADMIN_EMAIL)
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return configured.includes(email.trim().toLowerCase());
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

<<<<<<< HEAD
  if (token.startsWith(LOCAL_TOKEN_PREFIX)) {
    const localSession = verifyLocalAdminToken(token);
    if (!localSession) {
      res.status(401).json({ error: 'Unauthorized: Invalid or expired local admin session' });
      return;
    }
    req.user = {
      uid: localSession.uid,
      email: localSession.email,
    } as DecodedIdToken;
    next();
    return;
  }

=======
>>>>>>> 081256559e9dc241a6efa2ce9f5e237b5571577f
  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const email = req.user.email ?? '';
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, req.user.uid))
      .limit(1);

    const isAdminByEmail = isConfiguredAdminEmail(email);
    const role = isAdminByEmail ? 'admin' : existing[0]?.role ?? 'customer';

    await db
      .insert(users)
      .values({ uid: req.user.uid, email, role })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, role },
      });

    if (role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: Admin access required' });
      return;
    }

    req.userRole = role;
    next();
  } catch (error) {
    console.error('Error verifying admin role:', error);
    res.status(500).json({ error: 'Failed to verify admin permissions' });
  }
};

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

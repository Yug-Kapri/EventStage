import crypto from 'node:crypto';
import type {NextFunction, Request, Response} from 'express';
import jwt from 'jsonwebtoken';

const RUNTIME_JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
export const AUTH_COOKIE_NAME = 'eventstage_token';

export interface TokenPayload {
  role: 'org' | 'admin';
  id: string;
  email: string;
  name: string;
}

export interface AuthenticatedRequest extends Request {
  auth?: TokenPayload;
}

export function signAuthToken(payload: TokenPayload): string {
  return jwt.sign(payload, RUNTIME_JWT_SECRET, {expiresIn: '7d'});
}

export function verifyAuthToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, RUNTIME_JWT_SECRET) as TokenPayload;
    if (!decoded || (decoded.role !== 'org' && decoded.role !== 'admin') || !decoded.id) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function setAuthCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    (process.env.APP_URL?.startsWith('https://') ?? false);

  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${7 * 24 * 60 * 60}`,
  ];

  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearAuthCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    (process.env.APP_URL?.startsWith('https://') ?? false);

  const parts = [
    `${AUTH_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];

  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  res.setHeader('Set-Cookie', parts.join('; '));
}

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  return cookies[AUTH_COOKIE_NAME] || null;
}

export function verifyCsrfHeader(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith === 'EventStage') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through to rejection
    }
  }
  res.status(403).json({error: 'Invalid request origin or missing security header.'});
}

export function requireAuth(role?: 'org' | 'admin') {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const token = extractTokenFromRequest(req);
    if (!token) {
      res.status(401).json({error: 'Authentication required.'});
      return;
    }
    const payload = verifyAuthToken(token);
    if (!payload) {
      res.status(401).json({error: 'Session expired or invalid.'});
      return;
    }
    if (role && payload.role !== role) {
      res.status(403).json({error: 'Insufficient permissions for this resource.'});
      return;
    }
    req.auth = payload;
    next();
  };
}

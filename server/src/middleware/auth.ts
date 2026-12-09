import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db.js';
import type { AuthUser, UserRole } from '../types.js';

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

interface TokenPayload {
  sub: string;
  email: string;
}

export function signAuthToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, email: user.email } satisfies TokenPayload, config.jwtSecret, {
    expiresIn: '7d',
  });
}

export function resolveRoleForEmail(email: string): UserRole {
  return email.trim().toLowerCase() === config.keeperEmail ? 'keeper' : 'player';
}

export function verifyTokenAndLoadUser(token: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as TokenPayload;
    const row = db
      .prepare('SELECT id, email, name, role FROM users WHERE id = ?')
      .get(decoded.sub) as { id: string; email: string; name: string; role: UserRole } | undefined;
    if (!row) return null;

    // Sempre sincroniza o papel com o e-mail hardcoded do Mestre
    const effectiveRole = resolveRoleForEmail(row.email);
    if (effectiveRole !== row.role) {
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run(effectiveRole, row.id);
    }
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      role: effectiveRole,
    };
  } catch {
    return null;
  }
}

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.trim().length > 0) {
    return queryToken.trim();
  }
  return null;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractTokenFromRequest(req);
  if (!token) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return;
  }
  const user = verifyTokenAndLoadUser(token);
  if (!user) {
    res.status(401).json({ error: 'Sessão inválida ou expirada.' });
    return;
  }
  req.user = user;
  next();
}

export function requireKeeper(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return;
  }
  if (req.user.role !== 'keeper') {
    res.status(403).json({ error: 'Acesso restrito ao Mestre da campanha.' });
    return;
  }
  next();
}

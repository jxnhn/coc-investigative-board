import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import {
  requireAuth,
  resolveRoleForEmail,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import type { AuthUser } from '../types.js';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  try {
    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!emailRaw || !emailRaw.includes('@')) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    if (name.length < 2) {
      res.status(400).json({ error: 'Informe o nome do investigador (mínimo 2 caracteres).' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(emailRaw);
    if (existing) {
      res.status(409).json({ error: 'Este e-mail já está cadastrado.' });
      return;
    }

    const id = crypto.randomUUID();
    const role = resolveRoleForEmail(emailRaw);
    const passwordHash = await bcrypt.hash(password, 10);
    const now = new Date().toISOString();

    db.prepare(
      'INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, emailRaw, name, passwordHash, role, now);

    const user: AuthUser = { id, email: emailRaw, name, role };
    const token = signAuthToken(user);

    res.status(201).json({ token, user });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Erro interno ao registrar conta.' });
  }
});

authRouter.post('/login', async (req, res) => {
  try {
    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!emailRaw || !password) {
      res.status(400).json({ error: 'Informe e-mail e senha.' });
      return;
    }

    const row = db
      .prepare('SELECT id, email, name, password_hash, role FROM users WHERE email = ?')
      .get(emailRaw) as
      | { id: string; email: string; name: string; password_hash: string; role: string }
      | undefined;

    if (!row) {
      res.status(401).json({ error: 'E-mail ou senha inválidos.' });
      return;
    }

    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) {
      res.status(401).json({ error: 'E-mail ou senha inválidos.' });
      return;
    }

    const effectiveRole = resolveRoleForEmail(row.email);
    if (effectiveRole !== row.role) {
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run(effectiveRole, row.id);
    }

    const user: AuthUser = {
      id: row.id,
      email: row.email,
      name: row.name,
      role: effectiveRole,
    };
    const token = signAuthToken(user);

    res.json({ token, user });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Erro interno ao autenticar.' });
  }
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

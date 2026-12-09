import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { config } from '../config.js';
import { db } from '../db.js';
import { requireAuth, requireKeeper, type AuthenticatedRequest } from '../middleware/auth.js';

export const filesRouter = Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(config.uploadsDir, { recursive: true });
    cb(null, config.uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
    const safeExt = ext.length <= 10 ? ext : '';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: config.maxUploadSizeBytes },
  fileFilter: (_req, file, cb) => {
    const allowed =
      file.mimetype.startsWith('image/') ||
      file.mimetype === 'application/pdf' ||
      file.mimetype === 'text/plain';
    if (!allowed) {
      cb(new Error('Tipo de arquivo não suportado. Use imagens (PNG, JPG, WEBP, GIF), PDF ou TXT.'));
      return;
    }
    cb(null, true);
  },
});

filesRouter.post(
  '/upload',
  requireAuth,
  requireKeeper,
  upload.single('file'),
  (req: AuthenticatedRequest, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Nenhum arquivo enviado.' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const evidenceId = typeof req.body?.evidenceId === 'string' && req.body.evidenceId.trim()
      ? req.body.evidenceId.trim()
      : null;

    db.prepare(
      `INSERT INTO uploaded_files (id, filename, original_name, mime_type, size_bytes, evidence_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      req.file.filename,
      req.file.originalname,
      req.file.mimetype,
      req.file.size,
      evidenceId,
      now
    );

    res.status(201).json({
      file: {
        id,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
      },
    });
  }
);

filesRouter.get('/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const fileId = String(req.params.id);
  const row = db
    .prepare(
      'SELECT id, filename, original_name, mime_type, evidence_id FROM uploaded_files WHERE id = ?'
    )
    .get(fileId) as
    | {
        id: string;
        filename: string;
        original_name: string;
        mime_type: string;
        evidence_id: string | null;
      }
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'Arquivo não encontrado.' });
    return;
  }

  // Controle de permissão no backend: jogadores só podem baixar arquivos de evidências liberadas
  if (req.user?.role !== 'keeper') {
    const releasedLink = db
      .prepare(
        `SELECT e.id
         FROM evidences e
         WHERE e.is_released = 1
           AND (
             e.id = ?
             OR EXISTS (
               SELECT 1 FROM evidence_pages p
               WHERE p.evidence_id = e.id AND p.image_file_id = ?
             )
           )
         LIMIT 1`
      )
      .get(row.evidence_id ?? '', row.id);

    if (!releasedLink) {
      res.status(403).json({ error: 'Este material ainda não foi liberado pelo Mestre.' });
      return;
    }
  }

  const fullPath = path.join(config.uploadsDir, path.basename(row.filename));
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Arquivo indisponível no armazenamento.' });
    return;
  }

  res.setHeader('Content-Type', row.mime_type);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(fullPath);
});

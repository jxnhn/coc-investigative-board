import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { db } from '../db.js';
import type {
  EvidenceCategory,
  EvidencePageDTO,
  EvidencePageType,
  KeeperEvidenceDTO,
  PublicEvidenceDTO,
} from '../types.js';

interface EvidenceRow {
  id: string;
  title: string;
  category: EvidenceCategory;
  summary: string;
  keeper_notes?: string;
  is_released: number;
  released_at: string | null;
  created_at: string;
  updated_at: string;
}

interface PageRow {
  id: string;
  evidence_id: string;
  page_order: number;
  page_type: EvidencePageType;
  title: string;
  content_text: string;
  image_file_id: string | null;
  caption: string;
}

export interface PageInput {
  id?: string;
  pageType?: EvidencePageType;
  title?: string;
  contentText?: string;
  imageFileId?: string | null;
  caption?: string;
}

export interface EvidenceInput {
  title: string;
  category?: EvidenceCategory;
  summary?: string;
  keeperNotes?: string;
  pages?: PageInput[];
}

const VALID_CATEGORIES = new Set<EvidenceCategory>([
  'photo',
  'document',
  'letter',
  'newspaper',
  'report',
  'object',
  'other',
]);

const VALID_PAGE_TYPES = new Set<EvidencePageType>([
  'image',
  'text',
  'mixed',
  'letter',
  'newspaper',
  'report',
]);

function mapPageRow(row: PageRow): EvidencePageDTO {
  return {
    id: row.id,
    evidenceId: row.evidence_id,
    pageOrder: row.page_order,
    pageType: row.page_type,
    title: row.title,
    contentText: row.content_text,
    imageFileId: row.image_file_id,
    caption: row.caption,
  };
}

function getPagesByEvidenceIds(ids: string[]): Map<string, EvidencePageDTO[]> {
  const map = new Map<string, EvidencePageDTO[]>();
  if (ids.length === 0) return map;

  const placeholders = ids.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT id, evidence_id, page_order, page_type, title, content_text, image_file_id, caption
       FROM evidence_pages
       WHERE evidence_id IN (${placeholders})
       ORDER BY page_order ASC`
    )
    .all(...ids) as unknown as PageRow[];

  for (const row of rows) {
    const list = map.get(row.evidence_id) ?? [];
    list.push(mapPageRow(row));
    map.set(row.evidence_id, list);
  }
  return map;
}

function toPublicDTO(
  row: EvidenceRow,
  pages: EvidencePageDTO[],
  isRead?: boolean
): PublicEvidenceDTO {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    summary: row.summary,
    isReleased: row.is_released === 1,
    releasedAt: row.released_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(typeof isRead === 'boolean' ? { isRead } : {}),
    pages,
  };
}

export function listPublicEvidences(userId: string): PublicEvidenceDTO[] {
  // Projeção explícita: NUNCA seleciona keeper_notes nem evidências ocultas
  const rows = db
    .prepare(
      `SELECT e.id, e.title, e.category, e.summary, e.is_released, e.released_at, e.created_at, e.updated_at,
              CASE WHEN r.user_id IS NOT NULL THEN 1 ELSE 0 END AS is_read
       FROM evidences e
       LEFT JOIN evidence_reads r ON r.evidence_id = e.id AND r.user_id = ?
       WHERE e.is_released = 1
       ORDER BY COALESCE(e.released_at, e.created_at) DESC`
    )
    .all(userId) as unknown as (EvidenceRow & { is_read: number })[];

  const pagesMap = getPagesByEvidenceIds(rows.map((r) => r.id));
  return rows.map((row) => toPublicDTO(row, pagesMap.get(row.id) ?? [], row.is_read === 1));
}

export function getPublicEvidenceById(evidenceId: string): PublicEvidenceDTO | null {
  const row = db
    .prepare(
      `SELECT id, title, category, summary, is_released, released_at, created_at, updated_at
       FROM evidences
       WHERE id = ? AND is_released = 1`
    )
    .get(evidenceId) as unknown as EvidenceRow | undefined;

  if (!row) return null;
  const pagesMap = getPagesByEvidenceIds([row.id]);
  return toPublicDTO(row, pagesMap.get(row.id) ?? []);
}

export function listKeeperEvidences(): KeeperEvidenceDTO[] {
  const rows = db
    .prepare(
      `SELECT id, title, category, summary, keeper_notes, is_released, released_at, created_at, updated_at
       FROM evidences
       ORDER BY updated_at DESC`
    )
    .all() as unknown as EvidenceRow[];

  const pagesMap = getPagesByEvidenceIds(rows.map((r) => r.id));
  return rows.map((row) => ({
    ...toPublicDTO(row, pagesMap.get(row.id) ?? []),
    keeperNotes: row.keeper_notes ?? '',
  }));
}

export function getKeeperEvidenceById(evidenceId: string): KeeperEvidenceDTO | null {
  const row = db
    .prepare(
      `SELECT id, title, category, summary, keeper_notes, is_released, released_at, created_at, updated_at
       FROM evidences
       WHERE id = ?`
    )
    .get(evidenceId) as unknown as EvidenceRow | undefined;

  if (!row) return null;
  const pagesMap = getPagesByEvidenceIds([row.id]);
  return {
    ...toPublicDTO(row, pagesMap.get(row.id) ?? []),
    keeperNotes: row.keeper_notes ?? '',
  };
}

function replacePages(evidenceId: string, pages: PageInput[]): void {
  db.prepare('DELETE FROM evidence_pages WHERE evidence_id = ?').run(evidenceId);

  const insertPage = db.prepare(
    `INSERT INTO evidence_pages (id, evidence_id, page_order, page_type, title, content_text, image_file_id, caption)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const linkFile = db.prepare('UPDATE uploaded_files SET evidence_id = ? WHERE id = ?');

  pages.forEach((p, idx) => {
    const pageId = p.id && typeof p.id === 'string' ? p.id : crypto.randomUUID();
    const pageType: EvidencePageType =
      p.pageType && VALID_PAGE_TYPES.has(p.pageType) ? p.pageType : 'mixed';
    const imageFileId = p.imageFileId || null;

    insertPage.run(
      pageId,
      evidenceId,
      idx,
      pageType,
      (p.title ?? '').trim(),
      p.contentText ?? '',
      imageFileId,
      (p.caption ?? '').trim()
    );

    if (imageFileId) {
      linkFile.run(evidenceId, imageFileId);
    }
  });
}

export function createEvidence(input: EvidenceInput): KeeperEvidenceDTO {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const category: EvidenceCategory =
    input.category && VALID_CATEGORIES.has(input.category) ? input.category : 'document';

  db.prepare(
    `INSERT INTO evidences (id, title, category, summary, keeper_notes, is_released, released_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, NULL, ?, ?)`
  ).run(
    id,
    input.title.trim(),
    category,
    (input.summary ?? '').trim(),
    input.keeperNotes ?? '',
    now,
    now
  );

  const pages = Array.isArray(input.pages) ? input.pages : [];
  if (pages.length > 0) {
    replacePages(id, pages);
  }

  return getKeeperEvidenceById(id)!;
}

export function updateEvidence(evidenceId: string, input: EvidenceInput): KeeperEvidenceDTO | null {
  const existing = db.prepare('SELECT id FROM evidences WHERE id = ?').get(evidenceId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const category: EvidenceCategory =
    input.category && VALID_CATEGORIES.has(input.category) ? input.category : 'document';

  db.prepare(
    `UPDATE evidences
     SET title = ?, category = ?, summary = ?, keeper_notes = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    input.title.trim(),
    category,
    (input.summary ?? '').trim(),
    input.keeperNotes ?? '',
    now,
    evidenceId
  );

  if (Array.isArray(input.pages)) {
    replacePages(evidenceId, input.pages);
  }

  return getKeeperEvidenceById(evidenceId);
}

export function setEvidenceReleased(
  evidenceId: string,
  released: boolean
): { keeper: KeeperEvidenceDTO; removedNodeIds: string[] } | null {
  const existing = db.prepare('SELECT id FROM evidences WHERE id = ?').get(evidenceId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const releasedAt = released ? now : null;

  db.prepare(
    `UPDATE evidences
     SET is_released = ?, released_at = COALESCE(?, released_at), updated_at = ?
     WHERE id = ?`
  ).run(released ? 1 : 0, releasedAt, now, evidenceId);

  let removedNodeIds: string[] = [];
  if (!released) {
    // Se o Mestre ocultar uma evidência já colocada no quadro, ela é removida do quadro
    const nodes = db
      .prepare('SELECT id FROM board_nodes WHERE evidence_id = ?')
      .all(evidenceId) as unknown as { id: string }[];
    removedNodeIds = nodes.map((n) => n.id);
    if (removedNodeIds.length > 0) {
      db.prepare('DELETE FROM board_nodes WHERE evidence_id = ?').run(evidenceId);
    }
  }

  const keeper = getKeeperEvidenceById(evidenceId)!;
  return { keeper, removedNodeIds };
}

export function deleteEvidence(evidenceId: string): { deleted: boolean; removedNodeIds: string[] } {
  const existing = db.prepare('SELECT id FROM evidences WHERE id = ?').get(evidenceId);
  if (!existing) return { deleted: false, removedNodeIds: [] };

  const nodes = db
    .prepare('SELECT id FROM board_nodes WHERE evidence_id = ?')
    .all(evidenceId) as unknown as { id: string }[];
  const removedNodeIds = nodes.map((n) => n.id);

  const files = db
    .prepare('SELECT id, filename FROM uploaded_files WHERE evidence_id = ?')
    .all(evidenceId) as unknown as { id: string; filename: string }[];

  db.prepare('DELETE FROM evidences WHERE id = ?').run(evidenceId);

  for (const file of files) {
    db.prepare('DELETE FROM uploaded_files WHERE id = ?').run(file.id);
    const fullPath = path.join(config.uploadsDir, file.filename);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  }

  return { deleted: true, removedNodeIds };
}

export function markEvidenceAsRead(userId: string, evidenceId: string): boolean {
  const released = db
    .prepare('SELECT id FROM evidences WHERE id = ? AND is_released = 1')
    .get(evidenceId);
  if (!released) return false;

  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO evidence_reads (user_id, evidence_id, read_at)
     VALUES (?, ?, ?)`
  ).run(userId, evidenceId, now);
  return true;
}

import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

fs.mkdirSync(config.dataDir, { recursive: true });
fs.mkdirSync(config.uploadsDir, { recursive: true });

export const db = new DatabaseSync(config.dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('keeper', 'player')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS evidences (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'document',
    summary TEXT NOT NULL DEFAULT '',
    keeper_notes TEXT NOT NULL DEFAULT '',
    is_released INTEGER NOT NULL DEFAULT 0,
    released_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS uploaded_files (
    id TEXT PRIMARY KEY,
    filename TEXT NOT NULL UNIQUE,
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    evidence_id TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (evidence_id) REFERENCES evidences(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS evidence_pages (
    id TEXT PRIMARY KEY,
    evidence_id TEXT NOT NULL,
    page_order INTEGER NOT NULL DEFAULT 0,
    page_type TEXT NOT NULL DEFAULT 'mixed',
    title TEXT NOT NULL DEFAULT '',
    content_text TEXT NOT NULL DEFAULT '',
    image_file_id TEXT,
    caption TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (evidence_id) REFERENCES evidences(id) ON DELETE CASCADE,
    FOREIGN KEY (image_file_id) REFERENCES uploaded_files(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS evidence_reads (
    user_id TEXT NOT NULL,
    evidence_id TEXT NOT NULL,
    read_at TEXT NOT NULL,
    PRIMARY KEY (user_id, evidence_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (evidence_id) REFERENCES evidences(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS board_nodes (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('evidence', 'stickyNote', 'pin', 'freeText', 'group')),
    position_x REAL NOT NULL DEFAULT 0,
    position_y REAL NOT NULL DEFAULT 0,
    width REAL,
    height REAL,
    parent_id TEXT,
    z_index INTEGER NOT NULL DEFAULT 0,
    evidence_id TEXT,
    data_json TEXT NOT NULL DEFAULT '{}',
    created_by TEXT,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (evidence_id) REFERENCES evidences(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS board_edges (
    id TEXT PRIMARY KEY,
    source_node_id TEXT NOT NULL,
    target_node_id TEXT NOT NULL,
    source_handle TEXT,
    target_handle TEXT,
    color TEXT NOT NULL DEFAULT '#8f1d1d',
    line_style TEXT NOT NULL DEFAULT 'solid' CHECK (line_style IN ('solid', 'dashed', 'dotted')),
    label TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (source_node_id) REFERENCES board_nodes(id) ON DELETE CASCADE,
    FOREIGN KEY (target_node_id) REFERENCES board_nodes(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS board_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_evidence_pages_evidence ON evidence_pages(evidence_id, page_order);
  CREATE INDEX IF NOT EXISTS idx_board_nodes_evidence ON board_nodes(evidence_id);
  CREATE INDEX IF NOT EXISTS idx_uploaded_files_evidence ON uploaded_files(evidence_id);
`);

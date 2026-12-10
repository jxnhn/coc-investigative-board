import crypto from 'node:crypto';
import { db } from '../db.js';
import type { BoardEdgeDTO, BoardNodeDTO, BoardNodeType, LineStyle } from '../types.js';

interface NodeRow {
  id: string;
  type: BoardNodeType;
  position_x: number;
  position_y: number;
  width: number | null;
  height: number | null;
  parent_id: string | null;
  z_index: number;
  evidence_id: string | null;
  data_json: string;
  created_by: string | null;
  updated_at: string;
}

interface EdgeRow {
  id: string;
  source_node_id: string;
  target_node_id: string;
  source_handle: string | null;
  target_handle: string | null;
  color: string;
  line_style: LineStyle;
  label: string;
  created_by: string | null;
  updated_at: string;
}

const VALID_NODE_TYPES = new Set<BoardNodeType>([
  'evidence',
  'stickyNote',
  'pin',
  'freeText',
  'group',
]);

const VALID_LINE_STYLES = new Set<LineStyle>(['solid', 'dashed', 'dotted']);

function mapNodeRow(row: NodeRow): BoardNodeDTO {
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(row.data_json || '{}');
  } catch {
    data = {};
  }
  return {
    id: row.id,
    type: row.type,
    position: { x: row.position_x, y: row.position_y },
    width: row.width,
    height: row.height,
    parentId: row.parent_id,
    zIndex: row.z_index,
    evidenceId: row.evidence_id,
    data,
    createdBy: row.created_by,
    updatedAt: row.updated_at,
  };
}

function mapEdgeRow(row: EdgeRow): BoardEdgeDTO {
  return {
    id: row.id,
    source: row.source_node_id,
    target: row.target_node_id,
    sourceHandle: row.source_handle,
    targetHandle: row.target_handle,
    color: row.color,
    lineStyle: row.line_style,
    label: row.label,
    createdBy: row.created_by,
    updatedAt: row.updated_at,
  };
}

const DEFAULT_BOARD_TITLE = 'Quadro de Investigação';

export function getBoardTitle(): string {
  const row = db
    .prepare("SELECT value FROM board_meta WHERE key = 'title'")
    .get() as { value: string } | undefined;
  return row?.value?.trim() || DEFAULT_BOARD_TITLE;
}

export function setBoardTitle(title: string): string {
  const cleaned = title.trim().slice(0, 80) || DEFAULT_BOARD_TITLE;
  db.prepare(
    "INSERT INTO board_meta (key, value) VALUES ('title', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(cleaned);
  return cleaned;
}

export function getBoardState(): { title: string; nodes: BoardNodeDTO[]; edges: BoardEdgeDTO[] } {
  // Garante no backend que nunca retorna nós de evidências não liberadas
  const nodeRows = db
    .prepare(
      `SELECT n.*
       FROM board_nodes n
       LEFT JOIN evidences e ON e.id = n.evidence_id
       WHERE n.type != 'evidence' OR (e.id IS NOT NULL AND e.is_released = 1)
       ORDER BY n.z_index ASC, n.updated_at ASC`
    )
    .all() as unknown as NodeRow[];

  const validNodeIds = new Set(nodeRows.map((n) => n.id));

  const edgeRows = db
    .prepare('SELECT * FROM board_edges ORDER BY updated_at ASC')
    .all() as unknown as EdgeRow[];

  const edges = edgeRows
    .filter((e) => validNodeIds.has(e.source_node_id) && validNodeIds.has(e.target_node_id))
    .map(mapEdgeRow);

  return {
    title: getBoardTitle(),
    nodes: nodeRows.map(mapNodeRow),
    edges,
  };
}

export interface CreateNodeInput {
  id?: string;
  type: BoardNodeType;
  position: { x: number; y: number };
  width?: number | null;
  height?: number | null;
  parentId?: string | null;
  zIndex?: number;
  evidenceId?: string | null;
  data?: Record<string, unknown>;
}

export function createBoardNode(input: CreateNodeInput, userId: string): BoardNodeDTO | null {
  if (!VALID_NODE_TYPES.has(input.type)) return null;

  let evidenceId: string | null = null;
  if (input.type === 'evidence') {
    if (!input.evidenceId) return null;
    const ev = db
      .prepare('SELECT id FROM evidences WHERE id = ? AND is_released = 1')
      .get(input.evidenceId);
    if (!ev) return null;
    evidenceId = input.evidenceId;
  }

  const id = input.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const zIndex = typeof input.zIndex === 'number' ? input.zIndex : input.type === 'group' ? -10 : 10;

  db.prepare(
    `INSERT INTO board_nodes
     (id, type, position_x, position_y, width, height, parent_id, z_index, evidence_id, data_json, created_by, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.type,
    Number(input.position?.x ?? 0),
    Number(input.position?.y ?? 0),
    typeof input.width === 'number' ? input.width : null,
    typeof input.height === 'number' ? input.height : null,
    input.parentId ?? null,
    zIndex,
    evidenceId,
    JSON.stringify(input.data ?? {}),
    userId,
    now
  );

  const row = db.prepare('SELECT * FROM board_nodes WHERE id = ?').get(id) as unknown as NodeRow;
  return mapNodeRow(row);
}

export interface UpdateNodeInput {
  position?: { x: number; y: number };
  width?: number | null;
  height?: number | null;
  parentId?: string | null;
  zIndex?: number;
  data?: Record<string, unknown>;
}

export function updateBoardNode(nodeId: string, patch: UpdateNodeInput): BoardNodeDTO | null {
  const existing = db
    .prepare('SELECT * FROM board_nodes WHERE id = ?')
    .get(nodeId) as unknown as NodeRow | undefined;
  if (!existing) return null;

  const now = new Date().toISOString();
  const posX = patch.position ? Number(patch.position.x) : existing.position_x;
  const posY = patch.position ? Number(patch.position.y) : existing.position_y;
  const width = patch.width !== undefined ? patch.width : existing.width;
  const height = patch.height !== undefined ? patch.height : existing.height;
  const parentId = patch.parentId !== undefined ? patch.parentId : existing.parent_id;
  const zIndex = typeof patch.zIndex === 'number' ? patch.zIndex : existing.z_index;

  let mergedDataJson = existing.data_json;
  if (patch.data) {
    // Evidências oficiais preservam conteúdo original — apenas propriedades visuais leves (como rotação) são permitidas
    const currentData = JSON.parse(existing.data_json || '{}') as Record<string, unknown>;
    const nextData =
      existing.type === 'evidence'
        ? { ...currentData, rotation: patch.data.rotation ?? currentData.rotation }
        : { ...currentData, ...patch.data };
    mergedDataJson = JSON.stringify(nextData);
  }

  db.prepare(
    `UPDATE board_nodes
     SET position_x = ?, position_y = ?, width = ?, height = ?, parent_id = ?, z_index = ?, data_json = ?, updated_at = ?
     WHERE id = ?`
  ).run(posX, posY, width, height, parentId, zIndex, mergedDataJson, now, nodeId);

  const updated = db.prepare('SELECT * FROM board_nodes WHERE id = ?').get(nodeId) as unknown as NodeRow;
  return mapNodeRow(updated);
}

export function batchMoveBoardNodes(
  moves: Array<{ id: string; position: { x: number; y: number }; parentId?: string | null }>
): BoardNodeDTO[] {
  const now = new Date().toISOString();
  const stmt = db.prepare(
    `UPDATE board_nodes
     SET position_x = ?, position_y = ?, parent_id = COALESCE(?, parent_id), updated_at = ?
     WHERE id = ?`
  );
  const results: BoardNodeDTO[] = [];

  for (const m of moves) {
    stmt.run(
      Number(m.position.x),
      Number(m.position.y),
      m.parentId === undefined ? null : m.parentId,
      now,
      m.id
    );
    const row = db.prepare('SELECT * FROM board_nodes WHERE id = ?').get(m.id) as unknown as
      | NodeRow
      | undefined;
    if (row) results.push(mapNodeRow(row));
  }
  return results;
}

export function deleteBoardNode(nodeId: string): boolean {
  // Se for um grupo, desvincula filhos antes de remover o grupo
  db.prepare('UPDATE board_nodes SET parent_id = NULL WHERE parent_id = ?').run(nodeId);
  const result = db.prepare('DELETE FROM board_nodes WHERE id = ?').run(nodeId);
  return Number(result.changes) > 0;
}

export interface CreateEdgeInput {
  id?: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  color?: string;
  lineStyle?: LineStyle;
  label?: string;
}

export function createBoardEdge(input: CreateEdgeInput, userId: string): BoardEdgeDTO | null {
  if (!input.source || !input.target || input.source === input.target) return null;

  const src = db.prepare('SELECT id FROM board_nodes WHERE id = ?').get(input.source);
  const tgt = db.prepare('SELECT id FROM board_nodes WHERE id = ?').get(input.target);
  if (!src || !tgt) return null;

  const id = input.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const lineStyle: LineStyle =
    input.lineStyle && VALID_LINE_STYLES.has(input.lineStyle) ? input.lineStyle : 'solid';
  const color = typeof input.color === 'string' && input.color.trim() ? input.color.trim() : '#8f1d1d';

  db.prepare(
    `INSERT INTO board_edges
     (id, source_node_id, target_node_id, source_handle, target_handle, color, line_style, label, created_by, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.source,
    input.target,
    input.sourceHandle ?? null,
    input.targetHandle ?? null,
    color,
    lineStyle,
    (input.label ?? '').trim(),
    userId,
    now
  );

  const row = db.prepare('SELECT * FROM board_edges WHERE id = ?').get(id) as unknown as EdgeRow;
  return mapEdgeRow(row);
}

export function updateBoardEdge(
  edgeId: string,
  patch: { color?: string; lineStyle?: LineStyle; label?: string }
): BoardEdgeDTO | null {
  const existing = db
    .prepare('SELECT * FROM board_edges WHERE id = ?')
    .get(edgeId) as unknown as EdgeRow | undefined;
  if (!existing) return null;

  const color = patch.color ? patch.color.trim() : existing.color;
  const lineStyle =
    patch.lineStyle && VALID_LINE_STYLES.has(patch.lineStyle) ? patch.lineStyle : existing.line_style;
  const label = patch.label !== undefined ? patch.label.trim() : existing.label;
  const now = new Date().toISOString();

  db.prepare(
    'UPDATE board_edges SET color = ?, line_style = ?, label = ?, updated_at = ? WHERE id = ?'
  ).run(color, lineStyle, label, now, edgeId);

  const row = db.prepare('SELECT * FROM board_edges WHERE id = ?').get(edgeId) as unknown as EdgeRow;
  return mapEdgeRow(row);
}

export function deleteBoardEdge(edgeId: string): boolean {
  const result = db.prepare('DELETE FROM board_edges WHERE id = ?').run(edgeId);
  return Number(result.changes) > 0;
}

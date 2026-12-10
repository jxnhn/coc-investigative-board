export type UserRole = 'keeper' | 'player';

export type EvidenceCategory =
  | 'photo'
  | 'document'
  | 'letter'
  | 'newspaper'
  | 'report'
  | 'object'
  | 'other';

export type EvidencePageType =
  | 'image'
  | 'text'
  | 'mixed'
  | 'letter'
  | 'newspaper'
  | 'report';

export type BoardNodeType = 'evidence' | 'stickyNote' | 'pin' | 'freeText' | 'group';

export type LineStyle = 'solid' | 'dashed' | 'dotted';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface EvidencePage {
  id: string;
  evidenceId?: string;
  pageOrder: number;
  pageType: EvidencePageType;
  title: string;
  contentText: string;
  imageFileId: string | null;
  caption: string;
}

export interface PublicEvidence {
  id: string;
  title: string;
  category: EvidenceCategory;
  summary: string;
  isReleased: boolean;
  releasedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isRead?: boolean;
  pages: EvidencePage[];
}

export interface KeeperEvidence extends PublicEvidence {
  keeperNotes: string;
}

export interface BoardNodeDTO {
  id: string;
  type: BoardNodeType;
  position: { x: number; y: number };
  width: number | null;
  height: number | null;
  parentId: string | null;
  zIndex: number;
  evidenceId: string | null;
  data: Record<string, unknown>;
  createdBy: string | null;
  updatedAt: string;
}

export interface BoardEdgeDTO {
  id: string;
  source: string;
  target: string;
  sourceHandle: string | null;
  targetHandle: string | null;
  color: string;
  lineStyle: LineStyle;
  label: string;
  createdBy: string | null;
  updatedAt: string;
}

export interface OnlineUser {
  userId: string;
  name: string;
  role: UserRole;
}

export const CATEGORY_LABELS: Record<EvidenceCategory, string> = {
  photo: 'Fotografia',
  document: 'Documento',
  letter: 'Carta',
  newspaper: 'Recorte de Jornal',
  report: 'Relatório',
  object: 'Objeto / Local',
  other: 'Outro Material',
};

export const PAGE_TYPE_LABELS: Record<EvidencePageType, string> = {
  mixed: 'Imagem e Texto',
  image: 'Fotografia / Imagem',
  text: 'Texto Descritivo',
  letter: 'Carta Manuscrita',
  newspaper: 'Recorte de Jornal',
  report: 'Relatório Datilografado',
};

export const STICKY_COLORS = [
  { id: 'parchment', label: 'Amarelo Clássico', bg: '#f5e49c', border: '#ccb766', text: '#241c12' },
  { id: 'amber', label: 'Creme Antigo', bg: '#f2dec0', border: '#c7aa7e', text: '#261b0e' },
  { id: 'rose', label: 'Salmão Papel', bg: '#f0cbc2', border: '#c28f82', text: '#2b1614' },
  { id: 'sage', label: 'Verde Pálido', bg: '#d7e0c3', border: '#9dab80', text: '#1d2216' },
  { id: 'slate', label: 'Azul Arquivo', bg: '#d4dfe8', border: '#91a5b5', text: '#182026' },
] as const;

export const PIN_COLORS = [
  { id: 'crimson', label: 'Vermelho Vivo', hex: '#b81c1c' },
  { id: 'brass', label: 'Latão', hex: '#d4a656' },
  { id: 'emerald', label: 'Verde Escuro', hex: '#286646' },
  { id: 'navy', label: 'Azul Marinho', hex: '#234e70' },
  { id: 'obsidian', label: 'Preto Carvão', hex: '#1f1b19' },
] as const;

export const STRING_COLORS = [
  { id: 'crimson', label: 'Fio Vermelho', hex: '#b81c1c' },
  { id: 'twine', label: 'Barbante Cru', hex: '#f0e2c4' },
  { id: 'brass', label: 'Dourado', hex: '#d6a03c' },
  { id: 'navy', label: 'Azul Marinho', hex: '#1e4d73' },
  { id: 'forest', label: 'Verde Escuro', hex: '#265c3a' },
  { id: 'charcoal', label: 'Preto Nanquim', hex: '#1b1715' },
] as const;

export const GROUP_COLORS = [
  { id: 'brass', label: 'Madeira / Clássico', border: '#3b2412', bg: 'rgba(42, 24, 10, 0.14)' },
  { id: 'crimson', label: 'Suspeitos / Alerta', border: '#9e1919', bg: 'rgba(158, 25, 25, 0.12)' },
  { id: 'sage', label: 'Locais / Mapas', border: '#235235', bg: 'rgba(35, 82, 53, 0.13)' },
  { id: 'navy', label: 'Conexões / Oculto', border: '#1d3f5e', bg: 'rgba(29, 63, 94, 0.13)' },
] as const;

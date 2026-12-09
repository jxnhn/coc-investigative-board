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
  report: 'Relatório Policial',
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
  { id: 'parchment', label: 'Papel Antigo', bg: '#efe1b6', border: '#c5ae76', text: '#261d14' },
  { id: 'amber', label: 'Âmbar', bg: '#e8c98a', border: '#b7914c', text: '#271b0e' },
  { id: 'rose', label: 'Sépia Rosado', bg: '#e3beb6', border: '#b37d72', text: '#2b1614' },
  { id: 'sage', label: 'Musgo Pálido', bg: '#cfd4ba', border: '#8f9875', text: '#1d2216' },
  { id: 'slate', label: 'Cinza Arquivo', bg: '#cdd3d8', border: '#8a959e', text: '#182026' },
] as const;

export const PIN_COLORS = [
  { id: 'crimson', label: 'Vermelho Sangue', hex: '#a62121' },
  { id: 'brass', label: 'Latão', hex: '#c89e4c' },
  { id: 'emerald', label: 'Verde Escuro', hex: '#2e6b4e' },
  { id: 'navy', label: 'Azul Petróleo', hex: '#2a5678' },
  { id: 'obsidian', label: 'Preto Carvão', hex: '#231f1d' },
] as const;

export const STRING_COLORS = [
  { id: 'crimson', label: 'Fio Vermelho', hex: '#a62121' },
  { id: 'twine', label: 'Barbante Cru', hex: '#c9b186' },
  { id: 'brass', label: 'Dourado Antigo', hex: '#c49442' },
  { id: 'navy', label: 'Azul Marinho', hex: '#3a6c8e' },
  { id: 'forest', label: 'Verde Oliva', hex: '#4c7753' },
  { id: 'charcoal', label: 'Preto Nanquim', hex: '#1d1917' },
] as const;

export const GROUP_COLORS = [
  { id: 'brass', label: 'Pasta Parda', border: '#b89352', bg: 'rgba(184, 147, 82, 0.08)' },
  { id: 'crimson', label: 'Suspeitos / Alerta', border: '#a62121', bg: 'rgba(166, 33, 33, 0.09)' },
  { id: 'sage', label: 'Locais / Mapas', border: '#5c8264', bg: 'rgba(92, 130, 100, 0.09)' },
  { id: 'navy', label: 'Ocultismo', border: '#467294', bg: 'rgba(70, 114, 148, 0.09)' },
] as const;

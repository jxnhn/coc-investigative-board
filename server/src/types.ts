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

export interface EvidencePageDTO {
  id: string;
  evidenceId: string;
  pageOrder: number;
  pageType: EvidencePageType;
  title: string;
  contentText: string;
  imageFileId: string | null;
  caption: string;
}

export interface PublicEvidenceDTO {
  id: string;
  title: string;
  category: EvidenceCategory;
  summary: string;
  isReleased: boolean;
  releasedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isRead?: boolean;
  pages: EvidencePageDTO[];
}

export interface KeeperEvidenceDTO extends PublicEvidenceDTO {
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

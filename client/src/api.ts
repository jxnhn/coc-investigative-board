import type {
  AuthUser,
  BoardEdgeDTO,
  BoardNodeDTO,
  EvidenceCategory,
  EvidencePage,
  KeeperEvidence,
  PublicEvidence,
} from './types';

const TOKEN_STORAGE_KEY = 'arkham_board_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function getProtectedFileUrl(fileId: string | null | undefined): string | null {
  if (!fileId) return null;
  const token = getStoredToken();
  if (!token) return null;
  return `/api/files/${encodeURIComponent(fileId)}?token=${encodeURIComponent(token)}`;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, { ...init, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Erro na requisição (${response.status})`);
  }
  return data as T;
}

export const api = {
  register: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<{ user: AuthUser }>('/api/auth/me'),

  // Jogadores (evidências liberadas)
  listPublicEvidences: () => request<{ evidences: PublicEvidence[] }>('/api/evidences'),
  markEvidenceRead: (id: string) =>
    request<{ read: boolean }>(`/api/evidences/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    }),

  // Quadro
  getBoard: () =>
    request<{ title: string; nodes: BoardNodeDTO[]; edges: BoardEdgeDTO[] }>('/api/board'),
  updateBoardTitle: (title: string) =>
    request<{ title: string }>('/api/board/title', {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    }),

  // Painel do Mestre (exclusivo)
  listKeeperEvidences: () => request<{ evidences: KeeperEvidence[] }>('/api/keeper/evidences'),

  createEvidence: (payload: {
    title: string;
    category: EvidenceCategory;
    summary: string;
    keeperNotes: string;
    pages: Array<Omit<EvidencePage, 'id' | 'evidenceId' | 'pageOrder'> & { id?: string }>;
  }) =>
    request<{ evidence: KeeperEvidence }>('/api/keeper/evidences', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateEvidence: (
    id: string,
    payload: {
      title: string;
      category: EvidenceCategory;
      summary: string;
      keeperNotes: string;
      pages: Array<Omit<EvidencePage, 'id' | 'evidenceId' | 'pageOrder'> & { id?: string }>;
    }
  ) =>
    request<{ evidence: KeeperEvidence }>(`/api/keeper/evidences/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  setEvidenceReleased: (id: string, isReleased: boolean) =>
    request<{ evidence: KeeperEvidence }>(
      `/api/keeper/evidences/${encodeURIComponent(id)}/release`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isReleased }),
      }
    ),

  deleteEvidence: (id: string) =>
    request<{ deleted: boolean }>(`/api/keeper/evidences/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  uploadFile: async (file: File, evidenceId?: string) => {
    const formData = new FormData();
    formData.append('file', file);
    if (evidenceId) formData.append('evidenceId', evidenceId);
    return request<{
      file: { id: string; originalName: string; mimeType: string; sizeBytes: number };
    }>('/api/files/upload', {
      method: 'POST',
      body: formData,
    });
  },
};

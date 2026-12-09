import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Eye,
  EyeOff,
  FilePlus2,
  ImagePlus,
  LayoutDashboard,
  Lock,
  LogOut,
  Plus,
  Save,
  Search,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { api, getProtectedFileUrl } from '../api';
import {
  CATEGORY_LABELS,
  PAGE_TYPE_LABELS,
  type AuthUser,
  type EvidenceCategory,
  type EvidencePageType,
  type KeeperEvidence,
} from '../types';

interface KeeperPanelProps {
  user: AuthUser;
  onOpenBoard: () => void;
  onLogout: () => void;
}

interface DraftPage {
  id?: string;
  pageType: EvidencePageType;
  title: string;
  contentText: string;
  imageFileId: string | null;
  caption: string;
}

interface EvidenceDraft {
  id?: string;
  title: string;
  category: EvidenceCategory;
  summary: string;
  keeperNotes: string;
  pages: DraftPage[];
}

function emptyPage(): DraftPage {
  return {
    pageType: 'mixed',
    title: '',
    contentText: '',
    imageFileId: null,
    caption: '',
  };
}

function emptyDraft(): EvidenceDraft {
  return {
    title: '',
    category: 'document',
    summary: '',
    keeperNotes: '',
    pages: [emptyPage()],
  };
}

export const KeeperPanel: React.FC<KeeperPanelProps> = ({ user, onOpenBoard, onLogout }) => {
  const [evidences, setEvidences] = useState<KeeperEvidence[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<EvidenceCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'released' | 'hidden'>('all');

  const [draft, setDraft] = useState<EvidenceDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);

  async function loadEvidences() {
    setLoading(true);
    try {
      const res = await api.listKeeperEvidences();
      setEvidences(res.evidences);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao carregar evidências.',
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadEvidences();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return evidences.filter((ev) => {
      if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;
      if (statusFilter === 'released' && !ev.isReleased) return false;
      if (statusFilter === 'hidden' && ev.isReleased) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.summary.toLowerCase().includes(q) ||
        ev.keeperNotes.toLowerCase().includes(q)
      );
    });
  }, [evidences, search, categoryFilter, statusFilter]);

  const counts = useMemo(() => {
    const released = evidences.filter((e) => e.isReleased).length;
    return { total: evidences.length, released, hidden: evidences.length - released };
  }, [evidences]);

  function openNewEvidence() {
    setFeedback(null);
    setDraft(emptyDraft());
  }

  function openEditEvidence(ev: KeeperEvidence) {
    setFeedback(null);
    setDraft({
      id: ev.id,
      title: ev.title,
      category: ev.category,
      summary: ev.summary,
      keeperNotes: ev.keeperNotes,
      pages:
        ev.pages.length > 0
          ? ev.pages.map((p) => ({
              id: p.id,
              pageType: p.pageType,
              title: p.title,
              contentText: p.contentText,
              imageFileId: p.imageFileId,
              caption: p.caption,
            }))
          : [emptyPage()],
    });
  }

  async function handleFileUpload(pageIdx: number, file: File) {
    setUploadingIndex(pageIdx);
    setFeedback(null);
    try {
      const res = await api.uploadFile(file, draft?.id);
      setDraft((prev) => {
        if (!prev) return prev;
        const nextPages = [...prev.pages];
        nextPages[pageIdx] = { ...nextPages[pageIdx], imageFileId: res.file.id };
        return { ...prev, pages: nextPages };
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Falha ao enviar arquivo.',
      });
    } finally {
      setUploadingIndex(null);
    }
  }

  async function handleSaveDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    if (!draft.title.trim()) {
      setFeedback({ type: 'error', text: 'Informe um título para a evidência.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        title: draft.title.trim(),
        category: draft.category,
        summary: draft.summary.trim(),
        keeperNotes: draft.keeperNotes,
        pages: draft.pages.map((p) => ({
          id: p.id,
          pageType: p.pageType,
          title: p.title,
          contentText: p.contentText,
          imageFileId: p.imageFileId,
          caption: p.caption,
        })),
      };

      const res = draft.id
        ? await api.updateEvidence(draft.id, payload)
        : await api.createEvidence(payload);

      setEvidences((prev) => {
        const exists = prev.some((x) => x.id === res.evidence.id);
        if (exists) {
          return prev.map((x) => (x.id === res.evidence.id ? res.evidence : x));
        }
        return [res.evidence, ...prev];
      });
      setDraft(null);
      setFeedback({
        type: 'ok',
        text: draft.id
          ? 'Evidência atualizada nos arquivos do Mestre.'
          : 'Evidência arquivada como OCULTA. Libere-a quando os investigadores a encontrarem.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao salvar evidência.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleRelease(ev: KeeperEvidence) {
    setFeedback(null);
    if (ev.isReleased) {
      const ok = window.confirm(
        `Ocultar "${ev.title}" dos jogadores? Se já estiver fixada no quadro, ela será removida do mural.`
      );
      if (!ok) return;
    }

    try {
      const res = await api.setEvidenceReleased(ev.id, !ev.isReleased);
      setEvidences((prev) => prev.map((x) => (x.id === ev.id ? res.evidence : x)));
      setFeedback({
        type: 'ok',
        text: res.evidence.isReleased
          ? `"${ev.title}" foi liberada! A gaveta dos jogadores foi notificada em tempo real.`
          : `"${ev.title}" voltou ao status OCULTA.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao alterar visibilidade.',
      });
    }
  }

  async function handleDelete(ev: KeeperEvidence) {
    const ok = window.confirm(
      `Excluir permanentemente "${ev.title}" e todos os seus anexos? Esta ação não pode ser desfeita.`
    );
    if (!ok) return;
    try {
      await api.deleteEvidence(ev.id);
      setEvidences((prev) => prev.filter((x) => x.id !== ev.id));
      if (draft?.id === ev.id) setDraft(null);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao excluir evidência.',
      });
    }
  }

  function movePage(index: number, direction: -1 | 1) {
    setDraft((prev) => {
      if (!prev) return prev;
      const target = index + direction;
      if (target < 0 || target >= prev.pages.length) return prev;
      const copy = [...prev.pages];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return { ...prev, pages: copy };
    });
  }

  return (
    <div className="min-h-screen w-full bg-[#16100c] text-[#ece0ca] flex flex-col">
      {/* Cabeçalho do Painel do Mestre */}
      <header className="wood-panel border-b px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded bg-[#8f1d1d]/20 border border-[#8f1d1d]/60 flex items-center justify-center">
            <Lock className="w-5 h-5 text-[#d96b6b]" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-xl font-bold text-[#f3e8d2]">
                Painel do Mestre (Keeper)
              </h1>
              <span className="font-typewriter text-[10px] uppercase tracking-widest px-2 py-0.5 rounded bg-[#8f1d1d]/30 border border-[#8f1d1d]/60 text-[#f3baba]">
                Acesso Restrito
              </span>
            </div>
            <p className="text-xs text-[#b5a085]">
              Gerencie dossiês, notas secretas e controle manualmente o que chega à gaveta dos
              jogadores.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenBoard}
            className="px-3.5 py-2 rounded bg-[#2e2117] hover:bg-[#3f2d20] border border-[#624833] text-xs font-typewriter uppercase tracking-wider text-[#f3e8d2] flex items-center gap-2 transition-colors cursor-pointer"
          >
            <LayoutDashboard className="w-4 h-4 text-[#b89352]" />
            Abrir Quadro Colaborativo
          </button>

          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded bg-[#1b130e] border border-[#3a2a1e] text-xs text-[#cbb89d]">
            <span>{user.name}</span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="p-2 rounded bg-[#241811] hover:bg-[#3a251a] border border-[#4a3525] text-[#cbb89d] hover:text-[#f3e8d2] cursor-pointer"
            title="Sair"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 flex flex-col gap-6">
        {/* Métricas e Barra de Ações */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="wood-panel rounded-md border p-4">
            <span className="font-typewriter text-[11px] uppercase tracking-wider text-[#a99275]">
              Total no Arquivo
            </span>
            <p className="font-display text-3xl font-bold text-[#f3e8d2] mt-1">{counts.total}</p>
          </div>
          <div className="wood-panel rounded-md border p-4">
            <span className="font-typewriter text-[11px] uppercase tracking-wider text-[#8bb38e]">
              Liberadas aos Jogadores
            </span>
            <p className="font-display text-3xl font-bold text-[#cde6cf] mt-1">{counts.released}</p>
          </div>
          <div className="wood-panel rounded-md border p-4">
            <span className="font-typewriter text-[11px] uppercase tracking-wider text-[#d98a8a]">
              Ocultas (Secretas)
            </span>
            <p className="font-display text-3xl font-bold text-[#f3c6c6] mt-1">{counts.hidden}</p>
          </div>
          <button
            type="button"
            onClick={openNewEvidence}
            className="rounded-md bg-[#8f1d1d] hover:bg-[#a62626] border border-[#c44747] p-4 flex flex-col items-center justify-center gap-1.5 text-[#f7eedb] shadow-lg transition-colors cursor-pointer"
          >
            <FilePlus2 className="w-6 h-6" />
            <span className="font-typewriter text-xs uppercase tracking-widest">
              Nova Evidência
            </span>
          </button>
        </div>

        {feedback && (
          <div
            className={`px-4 py-3 rounded border text-sm flex items-center justify-between ${
              feedback.type === 'error'
                ? 'bg-[#8f1d1d]/20 border-[#a62626] text-[#f5c2c2]'
                : 'bg-[#2a4a32]/30 border-[#4d7c59] text-[#d0ebd6]'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Filtros */}
        <div className="wood-panel rounded-md border p-3.5 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#9a8468] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título, descrição ou notas secretas..."
              className="w-full pl-9 pr-3 py-2 rounded bg-[#140e0a] border border-[#453123] text-sm text-[#f3e8d2] placeholder-[#826f57] focus:outline-none focus:border-[#b89352]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as EvidenceCategory | 'all')}
            className="px-3 py-2 rounded bg-[#140e0a] border border-[#453123] text-sm text-[#e8dcc4] focus:outline-none focus:border-[#b89352]"
          >
            <option value="all">Todas as categorias</option>
            {(Object.keys(CATEGORY_LABELS) as EvidenceCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'released' | 'hidden')}
            className="px-3 py-2 rounded bg-[#140e0a] border border-[#453123] text-sm text-[#e8dcc4] focus:outline-none focus:border-[#b89352]"
          >
            <option value="all">Todos os status</option>
            <option value="hidden">Somente Ocultas</option>
            <option value="released">Somente Liberadas</option>
          </select>
        </div>

        {/* Lista de Evidências */}
        {loading ? (
          <div className="py-20 text-center font-typewriter text-sm text-[#a99275]">
            Consultando arquivos confidenciais...
          </div>
        ) : filtered.length === 0 ? (
          <div className="wood-panel rounded-md border border-dashed border-[#5c4330] py-16 px-6 text-center flex flex-col items-center">
            <BookOpen className="w-10 h-10 text-[#b89352]/60 mb-3" />
            <h2 className="font-display text-xl text-[#f3e8d2]">
              {evidences.length === 0
                ? 'O Arquivo da Campanha está vazio'
                : 'Nenhuma evidência corresponde aos filtros'}
            </h2>
            <p className="text-sm text-[#a99275] max-w-md mt-1.5">
              {evidences.length === 0
                ? 'Cadastre fotografias, recortes de jornais, cartas e relatórios policiais. Todas as pistas começam ocultas até você decidir liberá-las.'
                : 'Ajuste sua busca ou limpe os filtros para visualizar todas as evidências cadastradas.'}
            </p>
            {evidences.length === 0 && (
              <button
                type="button"
                onClick={openNewEvidence}
                className="mt-5 px-4 py-2 rounded bg-[#8f1d1d] hover:bg-[#a62626] text-xs font-typewriter uppercase tracking-wider text-[#f3e8d2] flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Cadastrar Primeira Evidência
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filtered.map((ev) => {
              const firstImage = ev.pages.find((p) => p.imageFileId)?.imageFileId;
              const thumbUrl = getProtectedFileUrl(firstImage);

              return (
                <div
                  key={ev.id}
                  className="wood-panel rounded-md border p-4 flex flex-col gap-3 hover:border-[#6e5038] transition-colors"
                >
                  <div className="flex items-start gap-4">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={ev.title}
                        className="w-20 h-20 object-cover rounded border border-[#5a422e] shrink-0 sepia-[0.25]"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded bg-[#140e0a] border border-[#453123] flex items-center justify-center shrink-0 text-[#7d674d] font-typewriter text-[10px] uppercase text-center p-1">
                        {CATEGORY_LABELS[ev.category]}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-typewriter text-[10px] uppercase tracking-wider border ${
                            ev.isReleased
                              ? 'bg-[#2a4a32]/40 border-[#4d7c59] text-[#bde3c4]'
                              : 'bg-[#8f1d1d]/25 border-[#9c3232] text-[#f0b4b4]'
                          }`}
                        >
                          {ev.isReleased ? (
                            <>
                              <Eye className="w-3 h-3" /> Liberada
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" /> Oculta
                            </>
                          )}
                        </span>
                        <span className="font-typewriter text-[10px] uppercase tracking-wider text-[#b89352]">
                          {CATEGORY_LABELS[ev.category]}
                        </span>
                        <span className="text-xs text-[#9c866a]">
                          • {ev.pages.length} {ev.pages.length === 1 ? 'página' : 'páginas'}
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-bold text-[#f3e8d2] mt-1 truncate">
                        {ev.title}
                      </h3>
                      {ev.summary && (
                        <p className="text-sm text-[#cbb89d] line-clamp-2 mt-0.5">{ev.summary}</p>
                      )}
                    </div>
                  </div>

                  {ev.keeperNotes && (
                    <div className="px-3 py-2 rounded bg-[#140d09] border border-[#5c2c2c]/60 text-xs text-[#e0b8b8]">
                      <span className="font-typewriter uppercase text-[10px] tracking-wider text-[#d97777] block mb-0.5">
                        Notas Secretas do Mestre (invisível aos jogadores)
                      </span>
                      <p className="line-clamp-2 whitespace-pre-wrap">{ev.keeperNotes}</p>
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#3b2a1e] flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleRelease(ev)}
                      className={`px-3 py-1.5 rounded font-typewriter text-[11px] uppercase tracking-wider flex items-center gap-1.5 border transition-colors cursor-pointer ${
                        ev.isReleased
                          ? 'bg-[#2a1d15] hover:bg-[#3d281d] border-[#6b4d37] text-[#e8dcc4]'
                          : 'bg-[#25422d] hover:bg-[#2f5439] border-[#4d7c59] text-[#dff3e3]'
                      }`}
                    >
                      {ev.isReleased ? (
                        <>
                          <Lock className="w-3.5 h-3.5" /> Ocultar dos Jogadores
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5" /> Liberar para Jogadores
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditEvidence(ev)}
                        className="px-3 py-1.5 rounded bg-[#2e2117] hover:bg-[#3f2d20] border border-[#5a422e] text-xs font-typewriter uppercase text-[#f3e8d2] cursor-pointer"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(ev)}
                        className="p-1.5 rounded bg-[#2a1515] hover:bg-[#471e1e] border border-[#6e2b2b] text-[#e3a3a3] cursor-pointer"
                        title="Excluir evidência"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal de Criação / Edição de Evidência */}
      {draft && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveDraft}
            className="w-full max-w-4xl max-h-[92vh] flex flex-col wood-panel rounded-lg border border-[#6e5038] overflow-hidden shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-[#453123] flex items-center justify-between bg-[#1b120d]">
              <div>
                <h2 className="font-display text-xl font-bold text-[#f3e8d2]">
                  {draft.id ? 'Editar Evidência do Arquivo' : 'Cadastrar Nova Evidência'}
                </h2>
                <p className="text-xs text-[#a99275]">
                  Adicione quantas páginas desejar — cada página aparecerá no dossiê folheável dos
                  jogadores quando liberada.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="p-1.5 rounded hover:bg-[#2f2118] text-[#cbb89d] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block font-typewriter text-xs uppercase tracking-wider text-[#cbb89d] mb-1">
                    Título da Evidência *
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    placeholder="Ex.: Relatório da Autópsia — Necrotério de Arkham"
                    className="w-full px-3.5 py-2 rounded bg-[#140e0a] border border-[#4a3525] text-[#f3e8d2] focus:outline-none focus:border-[#b89352]"
                  />
                </div>
                <div>
                  <label className="block font-typewriter text-xs uppercase tracking-wider text-[#cbb89d] mb-1">
                    Categoria
                  </label>
                  <select
                    value={draft.category}
                    onChange={(e) =>
                      setDraft({ ...draft, category: e.target.value as EvidenceCategory })
                    }
                    className="w-full px-3 py-2 rounded bg-[#140e0a] border border-[#4a3525] text-[#f3e8d2] focus:outline-none focus:border-[#b89352]"
                  >
                    {(Object.keys(CATEGORY_LABELS) as EvidenceCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-typewriter text-xs uppercase tracking-wider text-[#cbb89d] mb-1">
                  Resumo Público (visível aos jogadores quando liberada)
                </label>
                <textarea
                  rows={2}
                  value={draft.summary}
                  onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                  placeholder="Contexto breve de onde ou como a pista foi encontrada..."
                  className="w-full px-3.5 py-2 rounded bg-[#140e0a] border border-[#4a3525] text-[#f3e8d2] focus:outline-none focus:border-[#b89352]"
                />
              </div>

              <div className="p-4 rounded bg-[#1b1010] border border-[#6e2b2b]/80">
                <label className="flex items-center gap-2 font-typewriter text-xs uppercase tracking-wider text-[#e89e9e] mb-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  Notas Secretas do Mestre (NUNCA enviadas aos jogadores)
                </label>
                <textarea
                  rows={2}
                  value={draft.keeperNotes}
                  onChange={(e) => setDraft({ ...draft, keeperNotes: e.target.value })}
                  placeholder="Conexões ocultas, testes de Sanidade, verdades do Mythos..."
                  className="w-full px-3.5 py-2 rounded bg-[#120a0a] border border-[#5c2828] text-[#f0d8d8] placeholder-[#825c5c] focus:outline-none focus:border-[#b02a2a]"
                />
              </div>

              {/* Páginas da Evidência */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-typewriter text-xs uppercase tracking-widest text-[#b89352]">
                    Páginas do Dossiê ({draft.pages.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, pages: [...draft.pages, emptyPage()] })
                    }
                    className="px-3 py-1.5 rounded bg-[#2e2117] hover:bg-[#3f2d20] border border-[#624833] text-xs font-typewriter uppercase text-[#f3e8d2] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#b89352]" />
                    Adicionar Página
                  </button>
                </div>

                {draft.pages.map((page, idx) => {
                  const previewUrl = getProtectedFileUrl(page.imageFileId);
                  return (
                    <div
                      key={idx}
                      className="rounded-md bg-[#17110c] border border-[#463224] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-[#33241a] pb-2">
                        <span className="font-typewriter text-xs text-[#b89352]">
                          PÁGINA {idx + 1}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePage(idx, -1)}
                            className="p-1 rounded bg-[#241912] disabled:opacity-30 hover:bg-[#36261b] cursor-pointer"
                            title="Mover para cima"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draft.pages.length - 1}
                            onClick={() => movePage(idx, 1)}
                            className="p-1 rounded bg-[#241912] disabled:opacity-30 hover:bg-[#36261b] cursor-pointer"
                            title="Mover para baixo"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          {draft.pages.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  pages: draft.pages.filter((_, i) => i !== idx),
                                })
                              }
                              className="p-1 rounded bg-[#2c1515] hover:bg-[#4a1e1e] text-[#e3a3a3] cursor-pointer"
                              title="Remover página"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="md:col-span-2">
                          <label className="block text-xs text-[#b5a085] mb-1">
                            Título / Cabeçalho da Página
                          </label>
                          <input
                            type="text"
                            value={page.title}
                            onChange={(e) => {
                              const pages = [...draft.pages];
                              pages[idx] = { ...pages[idx], title: e.target.value };
                              setDraft({ ...draft, pages });
                            }}
                            placeholder="Ex.: Página 1 — Fotografia do Cais / Arkham Advertiser"
                            className="w-full px-3 py-1.5 rounded bg-[#110c09] border border-[#453123] text-sm text-[#f3e8d2] focus:outline-none focus:border-[#b89352]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-[#b5a085] mb-1">
                            Estilo da Página
                          </label>
                          <select
                            value={page.pageType}
                            onChange={(e) => {
                              const pages = [...draft.pages];
                              pages[idx] = {
                                ...pages[idx],
                                pageType: e.target.value as EvidencePageType,
                              };
                              setDraft({ ...draft, pages });
                            }}
                            className="w-full px-3 py-1.5 rounded bg-[#110c09] border border-[#453123] text-sm text-[#f3e8d2] focus:outline-none focus:border-[#b89352]"
                          >
                            {(Object.keys(PAGE_TYPE_LABELS) as EvidencePageType[]).map((pt) => (
                              <option key={pt} value={pt}>
                                {PAGE_TYPE_LABELS[pt]}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Upload de imagem / documento */}
                      <div className="flex flex-wrap items-center gap-4">
                        <label className="px-3.5 py-2 rounded bg-[#2a1e15] hover:bg-[#3c2b1e] border border-[#5e4430] text-xs font-typewriter uppercase text-[#f3e8d2] flex items-center gap-2 cursor-pointer">
                          <ImagePlus className="w-4 h-4 text-[#b89352]" />
                          {uploadingIndex === idx
                            ? 'Enviando...'
                            : page.imageFileId
                              ? 'Trocar Imagem'
                              : 'Anexar Imagem'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploadingIndex === idx}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void handleFileUpload(idx, file);
                              e.target.value = '';
                            }}
                          />
                        </label>

                        {previewUrl && (
                          <div className="flex items-center gap-3">
                            <img
                              src={previewUrl}
                              alt="Prévia"
                              className="h-16 w-24 object-cover rounded border border-[#5e4430]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const pages = [...draft.pages];
                                pages[idx] = { ...pages[idx], imageFileId: null };
                                setDraft({ ...draft, pages });
                              }}
                              className="text-xs text-[#e09393] hover:underline cursor-pointer"
                            >
                              Remover imagem
                            </button>
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs text-[#b5a085] mb-1">
                          Legenda / Data (opcional)
                        </label>
                        <input
                          type="text"
                          value={page.caption}
                          onChange={(e) => {
                            const pages = [...draft.pages];
                            pages[idx] = { ...pages[idx], caption: e.target.value };
                            setDraft({ ...draft, pages });
                          }}
                          placeholder="Ex.: 14 de outubro de 1926 — Anexo B"
                          className="w-full px-3 py-1.5 rounded bg-[#110c09] border border-[#453123] text-sm text-[#f3e8d2] focus:outline-none focus:border-[#b89352]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-[#b5a085] mb-1">
                          Texto / Transcrição da Página
                        </label>
                        <textarea
                          rows={4}
                          value={page.contentText}
                          onChange={(e) => {
                            const pages = [...draft.pages];
                            pages[idx] = { ...pages[idx], contentText: e.target.value };
                            setDraft({ ...draft, pages });
                          }}
                          placeholder="Conteúdo da carta, transcrição do recorte de jornal ou descrição detalhada..."
                          className="w-full px-3 py-2 rounded bg-[#110c09] border border-[#453123] text-sm text-[#f3e8d2] focus:outline-none focus:border-[#b89352]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#453123] bg-[#1b120d] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="px-4 py-2 rounded bg-[#261b14] hover:bg-[#36261c] border border-[#4a3525] text-xs font-typewriter uppercase text-[#cbb89d] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || uploadingIndex !== null}
                className="px-5 py-2 rounded bg-[#8f1d1d] hover:bg-[#a62626] disabled:opacity-50 border border-[#c44747] text-xs font-typewriter uppercase tracking-wider text-[#f3e8d2] flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Salvando...' : 'Salvar Evidência'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

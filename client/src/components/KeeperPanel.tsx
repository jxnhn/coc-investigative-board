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
    <div className="min-h-screen w-full bg-[#1e150f] text-[#f3e9d8] flex flex-col">
      {/* Cabeçalho limpo em marrom sólido */}
      <header className="bg-[#291d15] border-b border-[#433022] px-6 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-[#3a281c] border border-[#573e2c] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4 text-[#d8b174]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-display text-xl text-[#f7efe0]">Painel do Mestre</h1>
                <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded bg-[#3a281c] border border-[#593f2d] text-[#d8b174]">
                  Privado
                </span>
              </div>
              <p className="text-xs text-[#b59c80] mt-0.5">
                Cadastre evidências, guarde notas secretas e libere pistas manualmente.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenBoard}
              className="px-3.5 py-2 rounded-md bg-[#3a291d] hover:bg-[#4a3526] border border-[#5c4230] text-xs uppercase tracking-wider text-[#f3e9d8] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4 text-[#d8b174]" />
              Ir para o Quadro
            </button>

            <span className="hidden sm:inline-block px-3 py-2 rounded-md bg-[#221710] border border-[#3d2b1f] text-xs text-[#cbb59a]">
              {user.name}
            </span>

            <button
              type="button"
              onClick={onLogout}
              className="p-2 rounded-md bg-[#221710] hover:bg-[#3a281c] border border-[#433022] text-[#cbb59a] hover:text-[#f7efe0] transition-colors cursor-pointer"
              title="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-7 flex flex-col gap-6">
        {/* Resumo e ação principal */}
        <div className="flex flex-wrap items-stretch justify-between gap-4">
          <div className="grid grid-cols-3 gap-3 flex-1 min-w-[280px]">
            <div className="rounded-lg bg-[#291d15] border border-[#433022] px-4 py-3.5">
              <span className="text-[11px] uppercase tracking-wider text-[#a88f73]">Total</span>
              <p className="font-display text-2xl text-[#f7efe0] mt-1">{counts.total}</p>
            </div>
            <div className="rounded-lg bg-[#291d15] border border-[#433022] px-4 py-3.5">
              <span className="text-[11px] uppercase tracking-wider text-[#8fbf96]">Liberadas</span>
              <p className="font-display text-2xl text-[#d4eed8] mt-1">{counts.released}</p>
            </div>
            <div className="rounded-lg bg-[#291d15] border border-[#433022] px-4 py-3.5">
              <span className="text-[11px] uppercase tracking-wider text-[#e09999]">Ocultas</span>
              <p className="font-display text-2xl text-[#f5cece] mt-1">{counts.hidden}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={openNewEvidence}
            className="px-6 py-3.5 rounded-lg bg-[#9c2424] hover:bg-[#b32b2b] border border-[#c44545] text-xs uppercase tracking-widest text-[#faf2e6] flex items-center justify-center gap-2.5 transition-colors cursor-pointer shrink-0"
          >
            <FilePlus2 className="w-4 h-4" />
            Nova Evidência
          </button>
        </div>

        {feedback && (
          <div
            className={`px-4 py-3 rounded-lg border text-sm flex items-center justify-between ${
              feedback.type === 'error'
                ? 'bg-[#3b1c1c] border-[#7a3333] text-[#f5c4c4]'
                : 'bg-[#1f3324] border-[#3d6b47] text-[#d2edd8]'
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

        {/* Barra de busca e filtros */}
        <div className="rounded-lg bg-[#291d15] border border-[#433022] p-3 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#9c8469] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título, resumo ou notas secretas..."
              className="w-full pl-9 pr-3 py-2 rounded-md bg-[#1e150f] border border-[#433022] text-sm text-[#f3e9d8] placeholder-[#877058] focus:outline-none focus:border-[#c89d56]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as EvidenceCategory | 'all')}
            className="px-3 py-2 rounded-md bg-[#1e150f] border border-[#433022] text-sm text-[#e8dcc7] focus:outline-none focus:border-[#c89d56]"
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
            className="px-3 py-2 rounded-md bg-[#1e150f] border border-[#433022] text-sm text-[#e8dcc7] focus:outline-none focus:border-[#c89d56]"
          >
            <option value="all">Todos os status</option>
            <option value="hidden">Somente Ocultas</option>
            <option value="released">Somente Liberadas</option>
          </select>
        </div>

        {/* Lista de Evidências */}
        {loading ? (
          <div className="py-20 text-center text-sm text-[#a88f73]">
            Carregando arquivos...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg bg-[#291d15] border border-dashed border-[#523b2a] py-16 px-6 text-center flex flex-col items-center">
            <BookOpen className="w-9 h-9 text-[#c89d56]/60 mb-3" />
            <h2 className="font-display text-lg text-[#f7efe0]">
              {evidences.length === 0
                ? 'O arquivo da campanha está vazio'
                : 'Nenhuma evidência corresponde aos filtros'}
            </h2>
            <p className="text-sm text-[#a88f73] max-w-md mt-1.5">
              {evidences.length === 0
                ? 'Cadastre fotografias, recortes de jornais, cartas e relatórios. Todas as pistas começam ocultas até você decidir liberá-las.'
                : 'Ajuste sua busca ou limpe os filtros para visualizar todas as evidências cadastradas.'}
            </p>
            {evidences.length === 0 && (
              <button
                type="button"
                onClick={openNewEvidence}
                className="mt-5 px-4 py-2 rounded-md bg-[#9c2424] hover:bg-[#b32b2b] text-xs uppercase tracking-wider text-[#f7efe0] flex items-center gap-2 cursor-pointer"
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
                  className="rounded-lg bg-[#291d15] border border-[#433022] hover:border-[#634834] p-4 flex flex-col gap-3.5 transition-colors"
                >
                  <div className="flex items-start gap-4">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={ev.title}
                        className="w-20 h-20 object-cover rounded-md border border-[#523b2a] shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-md bg-[#1e150f] border border-[#433022] flex items-center justify-center shrink-0 text-[#9c8469] text-[10px] uppercase text-center p-1.5">
                        {CATEGORY_LABELS[ev.category]}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] uppercase tracking-wider border ${
                            ev.isReleased
                              ? 'bg-[#213826] border-[#42704c] text-[#c7e8cd]'
                              : 'bg-[#3b201c] border-[#783830] text-[#f0b9b4]'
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
                        <span className="text-[11px] uppercase tracking-wider text-[#d8b174]">
                          {CATEGORY_LABELS[ev.category]}
                        </span>
                        <span className="text-xs text-[#9c8469]">
                          • {ev.pages.length} {ev.pages.length === 1 ? 'pág.' : 'págs.'}
                        </span>
                      </div>

                      <h3 className="font-display text-lg text-[#f7efe0] mt-1.5 truncate">
                        {ev.title}
                      </h3>
                      {ev.summary && (
                        <p className="text-sm text-[#cbb59a] line-clamp-2 mt-0.5">{ev.summary}</p>
                      )}
                    </div>
                  </div>

                  {ev.keeperNotes && (
                    <div className="px-3.5 py-2.5 rounded-md bg-[#221611] border border-[#59342d] text-xs text-[#e3c5c0]">
                      <span className="uppercase text-[10px] tracking-wider text-[#e0938b] block mb-1">
                        Notas Secretas do Mestre
                      </span>
                      <p className="line-clamp-2 whitespace-pre-wrap">{ev.keeperNotes}</p>
                    </div>
                  )}

                  <div className="pt-3 border-t border-[#3b2a1e] flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleRelease(ev)}
                      className={`px-3 py-1.5 rounded-md text-xs uppercase tracking-wider flex items-center gap-1.5 border transition-colors cursor-pointer ${
                        ev.isReleased
                          ? 'bg-[#332318] hover:bg-[#453022] border-[#593f2d] text-[#e8dcc7]'
                          : 'bg-[#233d29] hover:bg-[#2d4f35] border-[#447550] text-[#ddf2e1]'
                      }`}
                    >
                      {ev.isReleased ? (
                        <>
                          <Lock className="w-3.5 h-3.5" /> Ocultar
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5" /> Liberar
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditEvidence(ev)}
                        className="px-3 py-1.5 rounded-md bg-[#36261b] hover:bg-[#473325] border border-[#593f2d] text-xs uppercase text-[#f3e9d8] transition-colors cursor-pointer"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(ev)}
                        className="p-1.5 rounded-md bg-[#361c1a] hover:bg-[#522623] border border-[#6e332e] text-[#edb5b0] transition-colors cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveDraft}
            className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-xl bg-[#291d15] border border-[#523b2a] overflow-hidden shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-[#3f2d20] flex items-center justify-between bg-[#241912]">
              <div>
                <h2 className="font-display text-xl text-[#f7efe0]">
                  {draft.id ? 'Editar Evidência' : 'Nova Evidência'}
                </h2>
                <p className="text-xs text-[#a88f73] mt-0.5">
                  Organize as páginas que aparecerão no dossiê quando a pista for liberada.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="w-8 h-8 rounded-full bg-[#3a281c] hover:bg-[#4d3626] text-[#e8dcc7] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs uppercase tracking-wider text-[#cbb59a] mb-1.5">
                    Título da Evidência *
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    placeholder="Ex.: Registro de Óbito — Anexo 04"
                    className="w-full px-3.5 py-2 rounded-md bg-[#1e150f] border border-[#4a3526] text-[#f3e9d8] focus:outline-none focus:border-[#c89d56]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#cbb59a] mb-1.5">
                    Categoria
                  </label>
                  <select
                    value={draft.category}
                    onChange={(e) =>
                      setDraft({ ...draft, category: e.target.value as EvidenceCategory })
                    }
                    className="w-full px-3 py-2 rounded-md bg-[#1e150f] border border-[#4a3526] text-[#f3e9d8] focus:outline-none focus:border-[#c89d56]"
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
                <label className="block text-xs uppercase tracking-wider text-[#cbb59a] mb-1.5">
                  Resumo Público (visível aos jogadores quando liberada)
                </label>
                <textarea
                  rows={2}
                  value={draft.summary}
                  onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                  placeholder="Contexto breve de onde ou como a pista foi encontrada..."
                  className="w-full px-3.5 py-2 rounded-md bg-[#1e150f] border border-[#4a3526] text-[#f3e9d8] focus:outline-none focus:border-[#c89d56]"
                />
              </div>

              <div className="p-4 rounded-lg bg-[#241613] border border-[#61342d]">
                <label className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#e8a29b] mb-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  Notas Secretas do Mestre (nunca enviadas aos jogadores)
                </label>
                <textarea
                  rows={2}
                  value={draft.keeperNotes}
                  onChange={(e) => setDraft({ ...draft, keeperNotes: e.target.value })}
                  placeholder="Conexões ocultas, segredos da trama, testes..."
                  className="w-full px-3.5 py-2 rounded-md bg-[#1c110f] border border-[#542e28] text-[#f0dcd8] placeholder-[#8a655e] focus:outline-none focus:border-[#b8443b]"
                />
              </div>

              {/* Páginas da Evidência */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs uppercase tracking-widest text-[#d8b174]">
                    Páginas do Dossiê ({draft.pages.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, pages: [...draft.pages, emptyPage()] })
                    }
                    className="px-3 py-1.5 rounded-md bg-[#36261b] hover:bg-[#473325] border border-[#593f2d] text-xs uppercase text-[#f3e9d8] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#d8b174]" />
                    Adicionar Página
                  </button>
                </div>

                {draft.pages.map((page, idx) => {
                  const previewUrl = getProtectedFileUrl(page.imageFileId);
                  return (
                    <div
                      key={idx}
                      className="rounded-lg bg-[#221710] border border-[#433022] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-[#36261b] pb-2">
                        <span className="text-xs uppercase tracking-wider text-[#d8b174]">
                          Página {idx + 1}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePage(idx, -1)}
                            className="p-1 rounded bg-[#302117] disabled:opacity-30 hover:bg-[#422f21] cursor-pointer"
                            title="Mover para cima"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draft.pages.length - 1}
                            onClick={() => movePage(idx, 1)}
                            className="p-1 rounded bg-[#302117] disabled:opacity-30 hover:bg-[#422f21] cursor-pointer"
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
                              className="p-1 rounded bg-[#3b1e1c] hover:bg-[#572926] text-[#edb5b0] cursor-pointer"
                              title="Remover página"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="md:col-span-2">
                          <label className="block text-xs text-[#b59c80] mb-1">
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
                            placeholder="Ex.: Página 1 — Fotografia do Local / Recorte de Jornal"
                            className="w-full px-3 py-1.5 rounded-md bg-[#1a120d] border border-[#433022] text-sm text-[#f3e9d8] focus:outline-none focus:border-[#c89d56]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-[#b59c80] mb-1">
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
                            className="w-full px-3 py-1.5 rounded-md bg-[#1a120d] border border-[#433022] text-sm text-[#f3e9d8] focus:outline-none focus:border-[#c89d56]"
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
                        <label className="px-3.5 py-2 rounded-md bg-[#332318] hover:bg-[#453022] border border-[#593f2d] text-xs uppercase text-[#f3e9d8] flex items-center gap-2 cursor-pointer">
                          <ImagePlus className="w-4 h-4 text-[#d8b174]" />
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
                              className="h-16 w-24 object-cover rounded border border-[#593f2d]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const pages = [...draft.pages];
                                pages[idx] = { ...pages[idx], imageFileId: null };
                                setDraft({ ...draft, pages });
                              }}
                              className="text-xs text-[#e8a29b] hover:underline cursor-pointer"
                            >
                              Remover imagem
                            </button>
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs text-[#b59c80] mb-1">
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
                          className="w-full px-3 py-1.5 rounded-md bg-[#1a120d] border border-[#433022] text-sm text-[#f3e9d8] focus:outline-none focus:border-[#c89d56]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-[#b59c80] mb-1">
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
                          className="w-full px-3 py-2 rounded-md bg-[#1a120d] border border-[#433022] text-sm text-[#f3e9d8] focus:outline-none focus:border-[#c89d56]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#3f2d20] bg-[#241912] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="px-4 py-2 rounded-md bg-[#332318] hover:bg-[#453022] border border-[#4f3828] text-xs uppercase text-[#cbb59a] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || uploadingIndex !== null}
                className="px-5 py-2 rounded-md bg-[#9c2424] hover:bg-[#b32b2b] disabled:opacity-50 border border-[#c44545] text-xs uppercase tracking-wider text-[#faf2e6] flex items-center gap-2 cursor-pointer"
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

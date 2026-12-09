import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PageFlip } from 'page-flip';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pin,
  X,
  ZoomIn,
} from 'lucide-react';
import { getProtectedFileUrl } from '../../api';
import { CATEGORY_LABELS, type EvidencePage, type PublicEvidence } from '../../types';

interface DossierViewerModalProps {
  evidences: PublicEvidence[];
  initialEvidenceId?: string | null;
  pinnedEvidenceIds: Set<string>;
  onMarkRead: (evidenceId: string) => void;
  onPinToBoard: (evidence: PublicEvidence) => void;
  onClose: () => void;
}

interface FlatSheet {
  key: string;
  kind: 'cover' | 'page' | 'backCover';
  evidence?: PublicEvidence;
  page?: EvidencePage;
  pageIndexInEvidence?: number;
  totalPagesInEvidence?: number;
}

export const DossierViewerModal: React.FC<DossierViewerModalProps> = ({
  evidences,
  initialEvidenceId,
  pinnedEvidenceIds,
  onMarkRead,
  onPinToBoard,
  onClose,
}) => {
  const sourceTemplatesRef = useRef<HTMLDivElement | null>(null);
  const bookStageRef = useRef<HTMLDivElement | null>(null);
  const flipInstanceRef = useRef<PageFlip | null>(null);

  const [currentSheetIdx, setCurrentSheetIdx] = useState(0);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);
  const [justPinnedId, setJustPinnedId] = useState<string | null>(null);

  // Ordena para que a evidência clicada comece primeiro, se especificada
  const orderedEvidences = useMemo(() => {
    if (!initialEvidenceId) return evidences;
    const target = evidences.find((e) => e.id === initialEvidenceId);
    if (!target) return evidences;
    return [target, ...evidences.filter((e) => e.id !== initialEvidenceId)];
  }, [evidences, initialEvidenceId]);

  const sheets = useMemo<FlatSheet[]>(() => {
    const list: FlatSheet[] = [];
    list.push({
      key: 'dossier-cover',
      kind: 'cover',
      evidence: orderedEvidences[0],
    });

    for (const ev of orderedEvidences) {
      if (ev.pages.length === 0) {
        list.push({
          key: `${ev.id}-empty`,
          kind: 'page',
          evidence: ev,
          page: {
            id: `${ev.id}-summary`,
            pageOrder: 0,
            pageType: 'text',
            title: ev.title,
            contentText: ev.summary || 'Documento sem conteúdo textual adicional.',
            imageFileId: null,
            caption: '',
          },
          pageIndexInEvidence: 1,
          totalPagesInEvidence: 1,
        });
      } else {
        ev.pages.forEach((p, idx) => {
          list.push({
            key: `${ev.id}-${p.id}-${idx}`,
            kind: 'page',
            evidence: ev,
            page: p,
            pageIndexInEvidence: idx + 1,
            totalPagesInEvidence: ev.pages.length,
          });
        });
      }
    }

    list.push({ key: 'dossier-back', kind: 'backCover' });
    return list;
  }, [orderedEvidences]);

  // Marca como examinada a evidência atualmente aberta
  const activeSheet = sheets[currentSheetIdx] ?? sheets[0];
  const activeEvidence = activeSheet?.evidence ?? orderedEvidences[0] ?? null;

  useEffect(() => {
    if (activeEvidence && !activeEvidence.isRead) {
      onMarkRead(activeEvidence.id);
    }
  }, [activeEvidence?.id, activeEvidence?.isRead, onMarkRead]);

  // Inicializa o StPageFlip em um host imperativo clonando os templates (imune ao StrictMode do React 19)
  useEffect(() => {
    const stage = bookStageRef.current;
    const templates = sourceTemplatesRef.current;
    if (!stage || !templates) return;

    const templateNodes = Array.from(templates.querySelectorAll<HTMLElement>('.dossier-sheet'));
    if (templateNodes.length === 0) return;

    stage.innerHTML = '';
    const host = document.createElement('div');
    stage.appendChild(host);

    const clonedPages = templateNodes.map((node) => {
      const clone = node.cloneNode(true) as HTMLElement;
      host.appendChild(clone);
      return clone;
    });

    const maxBookHeight = Math.max(400, Math.min(560, window.innerHeight - 210));
    const pageWidth = Math.max(300, Math.min(430, Math.floor((window.innerWidth - 96) / 2)));

    const pf = new PageFlip(host, {
      width: pageWidth,
      height: maxBookHeight,
      size: 'fixed',
      minWidth: 280,
      maxWidth: 480,
      minHeight: 380,
      maxHeight: 600,
      drawShadow: true,
      maxShadowOpacity: 0.5,
      showCover: true,
      mobileScrollSupport: false,
      flippingTime: 600,
      useMouseEvents: true,
      clickEventForward: true,
    });

    pf.loadFromHTML(clonedPages);
    pf.on('flip', (e) => {
      const idx = typeof e.data === 'number' ? e.data : 0;
      setCurrentSheetIdx(idx);
    });

    flipInstanceRef.current = pf;
    setCurrentSheetIdx(0);

    // Delegação de clique para ampliar imagem em lightbox
    const handleStageClick = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      const zoomEl = target?.closest<HTMLElement>('[data-zoom-url]');
      if (!zoomEl) return;
      ev.stopPropagation();
      ev.preventDefault();
      const url = zoomEl.getAttribute('data-zoom-url');
      const title = zoomEl.getAttribute('data-zoom-title') || '';
      if (url) {
        setLightboxImage({ url, title });
      }
    };
    stage.addEventListener('click', handleStageClick, true);

    // Abre automaticamente a primeira folha após a capa
    const timer = window.setTimeout(() => {
      try {
        if (sheets.length > 2) {
          pf.flipNext();
        }
      } catch {
        // Ignora se desmontado
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      stage.removeEventListener('click', handleStageClick, true);
      try {
        pf.destroy();
      } catch {
        // StPageFlip cleanup
      }
      stage.innerHTML = '';
      flipInstanceRef.current = null;
    };
  }, [sheets]);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (lightboxImage) setLightboxImage(null);
        else onClose();
      } else if (e.key === 'ArrowRight') {
        flipInstanceRef.current?.flipNext();
      } else if (e.key === 'ArrowLeft') {
        flipInstanceRef.current?.flipPrev();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxImage, onClose]);

  function handlePin() {
    if (!activeEvidence) return;
    onPinToBoard(activeEvidence);
    setJustPinnedId(activeEvidence.id);
    window.setTimeout(() => setJustPinnedId(null), 2000);
  }

  const isAlreadyPinned = activeEvidence ? pinnedEvidenceIds.has(activeEvidence.id) : false;

  return (
    <div className="fixed inset-0 z-50 bg-black/82 backdrop-blur-xs flex flex-col items-center justify-center p-4">
      {/* Topo do visualizador */}
      <div className="w-full max-w-5xl flex items-center justify-between gap-4 mb-3">
        <div>
          <p className="font-typewriter text-[10px] uppercase tracking-[0.22em] text-[#b89352]">
            Dossiê Físico de Investigação
          </p>
          <h2 className="font-display text-xl font-bold text-[#f3e8d2]">
            {activeEvidence ? activeEvidence.title : 'Arquivo Confidencial'}
          </h2>
        </div>

        {/* Botão X cinza normal */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar dossiê"
          title="Fechar (Esc)"
          className="w-9 h-9 rounded-full bg-neutral-700/85 hover:bg-neutral-600 text-neutral-100 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Palco imperativo do StPageFlip */}
      <div
        ref={bookStageRef}
        className="relative w-full max-w-5xl flex-1 min-h-[420px] flex items-center justify-center"
      />

      {/* Templates ocultos mantidos pelo React (clonados para o StPageFlip) */}
      <div ref={sourceTemplatesRef} className="hidden" aria-hidden="true">
        {sheets.map((sheet) => {
          if (sheet.kind === 'cover') {
            return (
              <div
                key={sheet.key}
                data-density="hard"
                className="dossier-sheet bg-[#3a291c] text-[#f3e8d2] border-2 border-[#6e5038] p-8 flex flex-col justify-between shadow-2xl select-none"
              >
                <div className="flex items-center justify-between">
                  <span className="font-typewriter text-[10px] uppercase tracking-[0.2em] text-[#cbb58d]">
                    Dept. de Investigação • 1926
                  </span>
                  <span className="stamp-confidential text-[10px] text-[#d96b6b]">
                    CONFIDENCIAL
                  </span>
                </div>

                <div className="my-auto py-8 border-y border-[#b89352]/35 text-center space-y-3">
                  <p className="font-typewriter text-xs uppercase tracking-[0.25em] text-[#b89352]">
                    Dossiê de Evidências
                  </p>
                  <h3 className="font-display text-3xl font-bold leading-tight text-[#f7eedb]">
                    {orderedEvidences.length === 1
                      ? orderedEvidences[0].title
                      : `Pasta do Caso (${orderedEvidences.length} itens)`}
                  </h3>
                  {orderedEvidences.length === 1 && orderedEvidences[0].summary && (
                    <p className="text-sm text-[#d9c7a8] max-w-xs mx-auto">
                      {orderedEvidences[0].summary}
                    </p>
                  )}
                </div>

                <div className="text-center font-typewriter text-[10px] uppercase tracking-widest text-[#b59c78]">
                  Clique no canto ou use as setas para folhear →
                </div>
              </div>
            );
          }

          if (sheet.kind === 'backCover') {
            return (
              <div
                key={sheet.key}
                data-density="hard"
                className="dossier-sheet bg-[#2c1f15] text-[#cbb58d] border-2 border-[#5a422e] p-8 flex flex-col items-center justify-center text-center select-none"
              >
                <div className="stamp-confidential text-xs text-[#b89352] mb-4">
                  FIM DO DOSSIÊ
                </div>
                <p className="font-typewriter text-xs max-w-xs leading-relaxed text-[#a99275]">
                  Fim dos documentos desta pasta. Use os controles abaixo para voltar às páginas
                  anteriores.
                </p>
              </div>
            );
          }

          const ev = sheet.evidence!;
          const page = sheet.page!;
          const imageUrl = getProtectedFileUrl(page.imageFileId);

          return (
            <div
              key={sheet.key}
              className="dossier-sheet paper-sheet border border-[#bda57e] p-6 flex flex-col justify-between overflow-hidden select-none"
            >
              {/* Cabeçalho da folha */}
              <div className="border-b border-[#b9a17a] pb-2 mb-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-typewriter text-[9px] uppercase tracking-[0.18em] text-[#8f1d1d]">
                    {CATEGORY_LABELS[ev.category]} • {ev.title}
                  </span>
                  <h4
                    className={`mt-0.5 text-[#1f1812] leading-snug truncate ${
                      page.pageType === 'report'
                        ? 'font-typewriter text-sm uppercase'
                        : page.pageType === 'letter'
                          ? 'font-display italic text-lg'
                          : 'font-display font-bold text-lg'
                    }`}
                  >
                    {page.title || ev.title}
                  </h4>
                </div>
                <span className="font-typewriter text-[10px] text-[#6d5742] shrink-0">
                  {sheet.pageIndexInEvidence}/{sheet.totalPagesInEvidence}
                </span>
              </div>

              {/* Corpo da folha */}
              <div className="flex-1 overflow-y-auto pr-1 space-y-3">
                {imageUrl && (
                  <div className="relative group rounded-xs overflow-hidden border border-[#a9916a] bg-[#1a1410] shadow-md">
                    <img
                      src={imageUrl}
                      alt={page.title || ev.title}
                      data-zoom-url={imageUrl}
                      data-zoom-title={page.title || ev.title}
                      className="w-full max-h-60 object-contain bg-[#140f0b] sepia-[0.15] cursor-zoom-in"
                    />
                    <button
                      type="button"
                      data-zoom-url={imageUrl}
                      data-zoom-title={page.title || ev.title}
                      className="absolute bottom-2 right-2 px-2 py-1 rounded bg-black/75 hover:bg-black text-[#f3e8d2] text-[10px] font-typewriter uppercase flex items-center gap-1 cursor-pointer"
                    >
                      <ZoomIn className="w-3 h-3" /> Ampliar
                    </button>
                  </div>
                )}

                {page.caption && (
                  <p className="font-typewriter text-[11px] italic text-[#5e4a38] border-l-2 border-[#8f1d1d]/60 pl-2">
                    {page.caption}
                  </p>
                )}

                {page.contentText && (
                  <div
                    className={`whitespace-pre-wrap leading-relaxed text-[#221a14] ${
                      page.pageType === 'report'
                        ? 'font-typewriter text-xs'
                        : page.pageType === 'letter'
                          ? 'font-serif-body italic text-[15px]'
                          : page.pageType === 'newspaper'
                            ? 'font-serif-body text-[14px] columns-1 sm:columns-2 gap-4'
                            : 'font-serif-body text-[15px]'
                    }`}
                  >
                    {page.contentText}
                  </div>
                )}
              </div>

              {/* Rodapé da folha */}
              <div className="pt-2 mt-2 border-t border-[#cbb58d] flex items-center justify-between text-[10px] font-typewriter text-[#6d5742]">
                <span>ARQUIVO POLICIAL DE ARKHAM</span>
                <span>FOLHA {sheet.pageIndexInEvidence}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Controles de navegação + Ação "Fixar no Quadro" (apenas se ainda não estiver fixada) */}
      <div className="w-full max-w-5xl mt-4 wood-panel rounded-lg border px-5 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => flipInstanceRef.current?.flipPrev()}
            disabled={currentSheetIdx <= 0}
            className="px-3 py-1.5 rounded bg-[#261a12] hover:bg-[#3a281c] disabled:opacity-35 border border-[#5a422e] text-xs font-typewriter uppercase text-[#f3e8d2] flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Anterior
          </button>

          <span className="px-3 font-typewriter text-xs text-[#cbb89d]">
            Página <strong className="text-[#f3e8d2]">{currentSheetIdx + 1}</strong> de{' '}
            <strong className="text-[#f3e8d2]">{sheets.length}</strong>
          </span>

          <button
            type="button"
            onClick={() => flipInstanceRef.current?.flipNext()}
            disabled={currentSheetIdx >= sheets.length - 1}
            className="px-3 py-1.5 rounded bg-[#261a12] hover:bg-[#3a281c] disabled:opacity-35 border border-[#5a422e] text-xs font-typewriter uppercase text-[#f3e8d2] flex items-center gap-1 cursor-pointer"
          >
            Próxima
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {activeEvidence && (
          <div className="flex items-center gap-3">
            {isAlreadyPinned ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-typewriter text-[#9fc4a4]">
                <CheckCircle2 className="w-4 h-4" /> Já fixada no quadro
              </span>
            ) : (
              <button
                type="button"
                onClick={handlePin}
                className="px-4 py-2 rounded bg-[#8f1d1d] hover:bg-[#a62626] border border-[#c44747] text-xs font-typewriter uppercase tracking-wider text-[#f7eedb] flex items-center gap-2 shadow cursor-pointer"
              >
                <Pin className="w-4 h-4" />
                {justPinnedId === activeEvidence.id ? 'Fixada no Quadro!' : 'Fixar no Quadro'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Lightbox para inspeção ampliada de fotografia/documento */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[60] bg-black/90 flex flex-col items-center justify-center p-6 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Fechar imagem ampliada"
            className="absolute top-5 right-5 w-9 h-9 rounded-full bg-neutral-700/85 hover:bg-neutral-600 text-neutral-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage.url}
            alt={lightboxImage.title}
            className="max-w-full max-h-[85vh] object-contain rounded border border-[#6e5038] shadow-2xl"
          />
          <p className="mt-3 font-typewriter text-xs text-[#e6d5b5]">{lightboxImage.title}</p>
        </div>
      )}
    </div>
  );
};

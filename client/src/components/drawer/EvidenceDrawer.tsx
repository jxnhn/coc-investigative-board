import React, { useMemo, useState } from 'react';
import { Archive, BookOpen, CheckCircle2, ChevronDown, ChevronUp, FolderOpen, Sparkles } from 'lucide-react';
import { getProtectedFileUrl } from '../../api';
import { CATEGORY_LABELS, type PublicEvidence } from '../../types';

interface EvidenceDrawerProps {
  evidences: PublicEvidence[];
  pinnedEvidenceIds: Set<string>;
  onOpenDossier: (evidencesToOpen: PublicEvidence[], initialId?: string) => void;
}

export const EvidenceDrawer: React.FC<EvidenceDrawerProps> = ({
  evidences,
  pinnedEvidenceIds,
  onOpenDossier,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'new' | 'archive'>('new');

  const newEvidences = useMemo(() => evidences.filter((e) => !e.isRead), [evidences]);
  const displayed = activeTab === 'new' ? newEvidences : evidences;

  return (
    <div className="fixed bottom-0 left-1/2 -translate-x-1/2 z-40 w-full max-w-4xl px-4 pointer-events-none">
      {/* Puxador da Gaveta (sempre visível na base do quadro) */}
      <div className="flex justify-center pointer-events-auto">
        <button
          type="button"
          onClick={() => {
            setIsOpen((prev) => {
              const next = !prev;
              if (next && newEvidences.length === 0) {
                setActiveTab('archive');
              } else if (next && newEvidences.length > 0) {
                setActiveTab('new');
              }
              return next;
            });
          }}
          className="group relative wood-panel border border-b-0 rounded-t-xl px-8 py-2.5 flex items-center gap-4 shadow-[0_-8px_30px_rgba(0,0,0,0.65)] hover:bg-[#2b1e16] transition-all cursor-pointer"
        >
          {/* Puxador metálico de latão */}
          <div className="w-10 h-2 rounded-full bg-gradient-to-b from-[#d8b46a] to-[#7f6334] border border-[#4a3525] shadow-inner" />

          <div className="flex items-center gap-2.5">
            <Archive className="w-4 h-4 text-[#b89352]" />
            <span className="font-typewriter text-xs uppercase tracking-[0.2em] text-[#f3e8d2]">
              Gaveta de Evidências
            </span>
          </div>

          {newEvidences.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#8f1d1d] border border-[#d45757] text-[10px] font-typewriter uppercase tracking-wider text-[#f7eedb] shadow animate-pulse">
              <Sparkles className="w-3 h-3" />
              {newEvidences.length} {newEvidences.length === 1 ? 'nova' : 'novas'}
            </span>
          )}

          {isOpen ? (
            <ChevronDown className="w-4 h-4 text-[#b89352]" />
          ) : (
            <ChevronUp className="w-4 h-4 text-[#b89352]" />
          )}
        </button>
      </div>

      {/* Interior da Gaveta com animação de abertura */}
      <div
        className={`pointer-events-auto wood-panel border border-b-0 rounded-t-lg overflow-hidden transition-all duration-300 ease-out origin-bottom ${
          isOpen
            ? 'max-h-[380px] opacity-100 translate-y-0'
            : 'max-h-0 opacity-0 translate-y-6 border-transparent pointer-events-none'
        }`}
      >
        <div className="p-4 flex flex-col gap-3 max-h-[380px]">
          {/* Abas internas da gaveta: Novas Descobertas vs Arquivo */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#453123] pb-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('new')}
                className={`px-3.5 py-1.5 rounded-t font-typewriter text-xs uppercase tracking-wider border transition-colors cursor-pointer flex items-center gap-2 ${
                  activeTab === 'new'
                    ? 'bg-[#cbb58d] text-[#1f1812] border-[#e6d5b5] font-bold'
                    : 'bg-[#1a120d] text-[#cbb89d] border-[#453123] hover:bg-[#2a1e16]'
                }`}
              >
                Novas Descobertas
                {newEvidences.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#8f1d1d] text-[#f3e8d2] text-[10px]">
                    {newEvidences.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('archive')}
                className={`px-3.5 py-1.5 rounded-t font-typewriter text-xs uppercase tracking-wider border transition-colors cursor-pointer flex items-center gap-2 ${
                  activeTab === 'archive'
                    ? 'bg-[#cbb58d] text-[#1f1812] border-[#e6d5b5] font-bold'
                    : 'bg-[#1a120d] text-[#cbb89d] border-[#453123] hover:bg-[#2a1e16]'
                }`}
              >
                Arquivo Completo ({evidences.length})
              </button>
            </div>

            {displayed.length > 0 && (
              <button
                type="button"
                onClick={() => onOpenDossier(displayed, displayed[0].id)}
                className="px-3.5 py-1.5 rounded bg-[#8f1d1d] hover:bg-[#a62626] border border-[#c44747] text-[11px] font-typewriter uppercase tracking-wider text-[#f3e8d2] flex items-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Folhear Dossiê ({displayed.length})
              </button>
            )}
          </div>

          {/* Lista de pastas/documentos dentro da gaveta */}
          {displayed.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center justify-center text-[#a99275]">
              <FolderOpen className="w-8 h-8 text-[#b89352]/50 mb-2" />
              <p className="font-typewriter text-xs uppercase tracking-wider">
                {activeTab === 'new'
                  ? 'Nenhuma evidência nova aguardando exame'
                  : 'Nenhuma evidência foi liberada pelo Mestre ainda'}
              </p>
              <p className="text-xs text-[#826f57] mt-1">
                Assim que o Mestre liberar uma pista, ela surgirá automaticamente nesta gaveta.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 overflow-y-auto pr-1 pb-1">
              {displayed.map((ev) => {
                const firstImage = ev.pages.find((p) => p.imageFileId)?.imageFileId;
                const thumbUrl = getProtectedFileUrl(firstImage);
                const isPinned = pinnedEvidenceIds.has(ev.id);

                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onOpenDossier(displayed, ev.id)}
                    className="group text-left paper-sheet rounded-xs border border-[#a9916a] p-3 hover:-translate-y-0.5 hover:border-[#8f1d1d] transition-all evidence-shadow flex flex-col gap-2 cursor-pointer"
                  >
                    <div className="flex items-start gap-2.5">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={ev.title}
                          className="w-12 h-12 object-cover rounded-xs border border-[#a9916a] shrink-0 sepia-[0.25]"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xs bg-[#e2d2b5] border border-[#b8a27c] flex items-center justify-center shrink-0 font-typewriter text-[8px] uppercase text-[#5e4a38] text-center p-1">
                          {CATEGORY_LABELS[ev.category]}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {!ev.isRead && (
                            <span className="px-1.5 py-0.2 rounded-xs bg-[#8f1d1d] text-[#f3e8d2] font-typewriter text-[9px] uppercase">
                              Nova
                            </span>
                          )}
                          <span className="font-typewriter text-[9px] uppercase text-[#7a6148] truncate">
                            {CATEGORY_LABELS[ev.category]}
                          </span>
                        </div>
                        <h4 className="font-display text-sm font-bold text-[#1f1812] leading-snug line-clamp-2 mt-0.5">
                          {ev.title}
                        </h4>
                      </div>
                    </div>

                    <div className="pt-1.5 border-t border-[#cbb58d] flex items-center justify-between text-[10px] font-typewriter text-[#5e4a38]">
                      <span>
                        {ev.pages.length} {ev.pages.length === 1 ? 'página' : 'páginas'}
                      </span>
                      {isPinned ? (
                        <span className="inline-flex items-center gap-1 text-[#2c5e36]">
                          <CheckCircle2 className="w-3 h-3" /> No quadro
                        </span>
                      ) : (
                        <span className="text-[#8f1d1d] group-hover:underline">Examinar →</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

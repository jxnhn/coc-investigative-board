import React from 'react';
import {
  FolderKanban,
  GitCommitHorizontal,
  Maximize2,
  MousePointer2,
  Pin,
  StickyNote,
  Type,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  GROUP_COLORS,
  PIN_COLORS,
  STICKY_COLORS,
  STRING_COLORS,
  type LineStyle,
} from '../../types';

export type ActiveTool = 'select' | 'stickyNote' | 'pin' | 'connect' | 'freeText' | 'group';

export interface ToolSettings {
  stickyColorId: string;
  pinColor: string;
  stringColor: string;
  lineStyle: LineStyle;
  textColor: string;
  textSize: number;
  groupColorId: string;
}

interface BoardSidebarProps {
  activeTool: ActiveTool;
  onSelectTool: (tool: ActiveTool) => void;
  settings: ToolSettings;
  onChangeSettings: (patch: Partial<ToolSettings>) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
}

const TOOLS: Array<{ id: ActiveTool; label: string; hint: string; icon: React.ReactNode }> = [
  {
    id: 'select',
    label: 'Selecionar',
    hint: 'Arrastar quadro, mover e selecionar elementos (Shift+Arrastar para seleção múltipla)',
    icon: <MousePointer2 className="w-4 h-4" />,
  },
  {
    id: 'stickyNote',
    label: 'Sticky Note',
    hint: 'Clique no quadro para fixar uma nota adesiva manuscrita',
    icon: <StickyNote className="w-4 h-4" />,
  },
  {
    id: 'pin',
    label: 'Pin',
    hint: 'Clique no quadro para posicionar um marcador visual',
    icon: <Pin className="w-4 h-4" />,
  },
  {
    id: 'connect',
    label: 'Conexão',
    hint: 'Arraste a partir de qualquer ponto vermelho de um elemento até outro',
    icon: <GitCommitHorizontal className="w-4 h-4" />,
  },
  {
    id: 'freeText',
    label: 'Texto Livre',
    hint: 'Clique no quadro para inserir título ou observação',
    icon: <Type className="w-4 h-4" />,
  },
  {
    id: 'group',
    label: 'Agrupar',
    hint: 'Clique no quadro para criar uma área de agrupamento visual',
    icon: <FolderKanban className="w-4 h-4" />,
  },
];

export const BoardSidebar: React.FC<BoardSidebarProps> = ({
  activeTool,
  onSelectTool,
  settings,
  onChangeSettings,
  onZoomIn,
  onZoomOut,
  onFitView,
}) => {
  return (
    <aside className="absolute left-4 top-20 z-30 flex items-start gap-2.5 select-none">
      {/* Barra principal de ferramentas */}
      <div className="wood-panel rounded-lg border p-2 flex flex-col gap-1.5 w-[132px]">
        <div className="px-2 py-1 border-b border-[#3c2a1e]">
          <span className="font-typewriter text-[10px] uppercase tracking-[0.18em] text-[#b89352]">
            Ferramentas
          </span>
        </div>

        {TOOLS.map((tool) => {
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onSelectTool(tool.id)}
              title={tool.hint}
              className={`w-full px-2.5 py-2 rounded flex items-center gap-2 text-left transition-all cursor-pointer border ${
                isActive
                  ? 'bg-[#8f1d1d] border-[#c44747] text-[#f7eedb] shadow-inner'
                  : 'bg-transparent border-transparent text-[#cbb89d] hover:bg-[#2c1f16] hover:text-[#f3e8d2]'
              }`}
            >
              <span className={isActive ? 'text-[#f3e8d2]' : 'text-[#b89352]'}>{tool.icon}</span>
              <span className="font-typewriter text-[11px] tracking-wide truncate">
                {tool.label}
              </span>
            </button>
          );
        })}

        <div className="pt-2 mt-1 border-t border-[#3c2a1e] flex items-center justify-between gap-1 px-1">
          <button
            type="button"
            onClick={onZoomOut}
            className="p-1.5 rounded bg-[#1b130e] hover:bg-[#32231a] border border-[#453123] text-[#cbb89d] cursor-pointer"
            title="Afastar zoom"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            className="p-1.5 rounded bg-[#1b130e] hover:bg-[#32231a] border border-[#453123] text-[#cbb89d] cursor-pointer"
            title="Aproximar zoom"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onFitView}
            className="p-1.5 rounded bg-[#1b130e] hover:bg-[#32231a] border border-[#453123] text-[#cbb89d] cursor-pointer"
            title="Enquadrar todo o quadro"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Painel contextual de opções da ferramenta ativa */}
      {activeTool !== 'select' && (
        <div className="wood-panel rounded-lg border p-3 w-52 space-y-2.5">
          {activeTool === 'stickyNote' && (
            <>
              <p className="font-typewriter text-[10px] uppercase tracking-wider text-[#b89352]">
                Cor da Nota
              </p>
              <div className="flex flex-wrap gap-2">
                {STICKY_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onChangeSettings({ stickyColorId: c.id })}
                    style={{ backgroundColor: c.bg }}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      settings.stickyColorId === c.id
                        ? 'border-white scale-110'
                        : 'border-black/40'
                    }`}
                    title={c.label}
                  />
                ))}
              </div>
              <p className="text-[11px] text-[#a99275]">
                Clique em qualquer ponto livre do quadro para colar a nota.
              </p>
            </>
          )}

          {activeTool === 'pin' && (
            <>
              <p className="font-typewriter text-[10px] uppercase tracking-wider text-[#b89352]">
                Cor do Pin
              </p>
              <div className="flex flex-wrap gap-2">
                {PIN_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onChangeSettings({ pinColor: c.hex })}
                    style={{ backgroundColor: c.hex }}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      settings.pinColor === c.hex ? 'border-white scale-110' : 'border-black/40'
                    }`}
                    title={c.label}
                  />
                ))}
              </div>
              <p className="text-[11px] text-[#a99275]">
                Clique no quadro para fixar o marcador. Você pode ligar fios diretamente nele.
              </p>
            </>
          )}

          {activeTool === 'connect' && (
            <>
              <p className="font-typewriter text-[10px] uppercase tracking-wider text-[#b89352]">
                Cor do Fio / Linha
              </p>
              <div className="flex flex-wrap gap-2">
                {STRING_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onChangeSettings({ stringColor: c.hex })}
                    style={{ backgroundColor: c.hex }}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      settings.stringColor === c.hex
                        ? 'border-white scale-110'
                        : 'border-black/40'
                    }`}
                    title={c.label}
                  />
                ))}
              </div>
              <p className="font-typewriter text-[10px] uppercase tracking-wider text-[#b89352] pt-1">
                Estilo da Linha
              </p>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'solid', label: 'Contínua' },
                    { id: 'dashed', label: 'Tracejada' },
                    { id: 'dotted', label: 'Pontilhada' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onChangeSettings({ lineStyle: st.id })}
                    className={`px-1.5 py-1 rounded text-[10px] font-typewriter border cursor-pointer ${
                      settings.lineStyle === st.id
                        ? 'bg-[#8f1d1d] border-[#c44747] text-[#f3e8d2]'
                        : 'bg-[#17100c] border-[#453123] text-[#cbb89d]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#a99275]">
                Arraste de um ponto vermelho de um elemento até outro para conectá-los.
              </p>
            </>
          )}

          {activeTool === 'freeText' && (
            <>
              <p className="font-typewriter text-[10px] uppercase tracking-wider text-[#b89352]">
                Cor e Tamanho
              </p>
              <div className="flex flex-wrap gap-2">
                {['#f3e8d2', '#d97777', '#d8b46a', '#9fc4a4', '#9ab8d4'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onChangeSettings({ textColor: hex })}
                    style={{ backgroundColor: hex }}
                    className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                      settings.textColor === hex ? 'border-white scale-110' : 'border-black/40'
                    }`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {[16, 22, 30, 40].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onChangeSettings({ textSize: size })}
                    className={`py-1 rounded text-[10px] font-typewriter border cursor-pointer ${
                      settings.textSize === size
                        ? 'bg-[#8f1d1d] border-[#c44747] text-[#f3e8d2]'
                        : 'bg-[#17100c] border-[#453123] text-[#cbb89d]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#a99275]">
                Clique no quadro para inserir o texto.
              </p>
            </>
          )}

          {activeTool === 'group' && (
            <>
              <p className="font-typewriter text-[10px] uppercase tracking-wider text-[#b89352]">
                Tema do Agrupamento
              </p>
              <div className="flex flex-wrap gap-2">
                {GROUP_COLORS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onChangeSettings({ groupColorId: g.id })}
                    style={{ backgroundColor: g.border }}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      settings.groupColorId === g.id
                        ? 'border-white scale-110'
                        : 'border-black/40'
                    }`}
                    title={g.label}
                  />
                ))}
              </div>
              <p className="text-[11px] text-[#a99275]">
                Clique no quadro para criar uma área de agrupamento redimensionável.
              </p>
            </>
          )}
        </div>
      )}
    </aside>
  );
};

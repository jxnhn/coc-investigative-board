import React from 'react';
import {
  FolderKanban,
  MousePointer2,
  Pin,
  StickyNote,
  Type,
} from 'lucide-react';
import {
  GROUP_COLORS,
  PIN_COLORS,
  type LineStyle,
} from '../../types';

export type ActiveTool = 'select' | 'stickyNote' | 'pin' | 'freeText' | 'group';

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
}

const TOOLS: Array<{ id: ActiveTool; label: string; hint: string; icon: React.ReactNode }> = [
  {
    id: 'select',
    label: 'Selecionar',
    hint: 'Selecionar e mover elementos (Shift+Arrastar para seleção múltipla)',
    icon: <MousePointer2 className="w-5 h-5" />,
  },
  {
    id: 'stickyNote',
    label: 'Nota',
    hint: 'Nota — clique no quadro para colar uma nota',
    icon: <StickyNote className="w-5 h-5" />,
  },
  {
    id: 'pin',
    label: 'Pin',
    hint: 'Pin — clique no quadro para posicionar um marcador',
    icon: <Pin className="w-5 h-5" />,
  },
  {
    id: 'freeText',
    label: 'Texto',
    hint: 'Texto — clique no quadro para inserir um texto',
    icon: <Type className="w-5 h-5" />,
  },
  {
    id: 'group',
    label: 'Agrupar',
    hint: 'Agrupar — clique no quadro para criar uma área de agrupamento',
    icon: <FolderKanban className="w-5 h-5" />,
  },
];

export const BoardSidebar: React.FC<BoardSidebarProps> = ({
  activeTool,
  onSelectTool,
  settings,
  onChangeSettings,
}) => {
  return (
    <aside className="absolute left-4 top-20 z-30 flex items-start gap-2.5 select-none">
      {/* Barra compacta somente ícones */}
      <div className="wood-panel rounded-lg border p-1.5 flex flex-col gap-1.5">
        {TOOLS.map((tool) => {
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onSelectTool(tool.id)}
              title={`${tool.label} — ${tool.hint}`}
              aria-label={tool.label}
              className={`w-11 h-11 rounded flex items-center justify-center transition-all cursor-pointer border ${
                isActive
                  ? 'bg-[#8f1d1d] border-[#c44747] text-[#f7eedb] shadow-inner'
                  : 'bg-transparent border-transparent text-[#b89352] hover:bg-[#2c1f16] hover:text-[#f3e8d2]'
              }`}
            >
              {tool.icon}
            </button>
          );
        })}
      </div>

      {/* Painel contextual de opções da ferramenta ativa (Nota é colocada direto no quadro e a cor escolhida na própria nota) */}
      {activeTool !== 'select' && activeTool !== 'stickyNote' && (
        <div className="wood-panel rounded-lg border p-3 w-48 space-y-2.5">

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
                Clique no quadro para fixar o marcador.
              </p>
            </>
          )}

          {activeTool === 'freeText' && (
            <>
              <p className="font-typewriter text-[10px] uppercase tracking-wider text-[#d4a656]">
                Tinta e Tamanho
              </p>
              <div className="flex flex-wrap gap-2">
                {['#1a1512', '#9e1919', '#1e466b', '#225233', '#5c3818'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onChangeSettings({ textColor: hex })}
                    style={{ backgroundColor: hex }}
                    className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                      settings.textColor === hex ? 'border-[#f5efe0] scale-110' : 'border-white/30'
                    }`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { label: 'S', size: 14 },
                    { label: 'M', size: 20 },
                    { label: 'L', size: 26 },
                    { label: 'XL', size: 34 },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => onChangeSettings({ textSize: opt.size })}
                    className={`py-1 rounded text-[10px] font-typewriter border cursor-pointer ${
                      settings.textSize === opt.size
                        ? 'bg-[#a81c1c] border-[#d64545] text-[#f5efe0]'
                        : 'bg-[#24170e] border-[#6b492c] text-[#e8dcc2]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#cbb894]">
                Clique no quadro para colar a etiqueta de texto.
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
                Clique no quadro para criar um agrupamento.
              </p>
            </>
          )}
        </div>
      )}
    </aside>
  );
};

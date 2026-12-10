import React, { useEffect, useState } from 'react';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import { BookOpen, Copy, Trash2 } from 'lucide-react';
import { getProtectedFileUrl } from '../../api';
import {
  CATEGORY_LABELS,
  GROUP_COLORS,
  PIN_COLORS,
  STICKY_COLORS,
  type PublicEvidence,
} from '../../types';

export interface BoardNodeActions {
  onUpdateData: (nodeId: string, patchData: Record<string, unknown>) => void;
  onResizeEnd: (nodeId: string, width: number, height: number, x: number, y: number) => void;
  onDeleteNode: (nodeId: string) => void;
  onDuplicateNode: (nodeId: string) => void;
  onInspectEvidence: (evidenceId: string) => void;
}

const handleClass = '!opacity-75 hover:!opacity-100';

function FourWayHandles() {
  return (
    <>
      <Handle id="top" type="source" position={Position.Top} className={handleClass} />
      <Handle id="right" type="source" position={Position.Right} className={handleClass} />
      <Handle id="bottom" type="source" position={Position.Bottom} className={handleClass} />
      <Handle id="left" type="source" position={Position.Left} className={handleClass} />
    </>
  );
}

/* =========================
 * 1. EVIDÊNCIA OFICIAL
 * ========================= */
export const EvidenceNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const evidence = data.evidence as PublicEvidence | undefined;
  const actions = data.actions as BoardNodeActions | undefined;
  const rotation = typeof data.rotation === 'number' ? data.rotation : 0;

  if (!evidence) {
    return (
      <div className="paper-sheet p-3 rounded border border-[#9f865d] w-56 text-xs text-[#6d5742]">
        Evidência indisponível.
      </div>
    );
  }

  const firstImagePage = evidence.pages.find((p) => p.imageFileId);
  const imageUrl = getProtectedFileUrl(firstImagePage?.imageFileId);
  const isPhoto = evidence.category === 'photo' || evidence.category === 'object';

  return (
    <div
      style={{ transform: `rotate(${rotation}deg)` }}
      className={`group relative w-64 transition-shadow ${
        selected ? 'ring-2 ring-[#b89352] shadow-2xl' : ''
      }`}
    >
      <FourWayHandles />

      {/* Barra de ações flutuante ao selecionar a evidência */}
      {selected && (
        <div
          style={{ transform: `translateX(-50%) rotate(${-rotation}deg)` }}
          className="nodrag absolute -top-12 left-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#1b130e]/95 border border-[#6e5038] shadow-xl z-40 whitespace-nowrap"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              actions?.onDuplicateNode(id);
            }}
            className="px-2 py-1 rounded bg-[#2e2117] hover:bg-[#3f2d20] text-[#f3e8d2] font-typewriter text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Duplicar evidência no quadro (Ctrl+C / Ctrl+V)"
          >
            <Copy className="w-3.5 h-3.5 text-[#b89352]" />
            Duplicar
          </button>
          <div className="w-px h-4 bg-[#4a3525]" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              actions?.onDeleteNode(id);
            }}
            className="px-2 py-1 rounded bg-[#3b1616] hover:bg-[#5c1f1f] text-[#f3c6c6] font-typewriter text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Excluir do quadro (Delete)"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Excluir
          </button>
        </div>
      )}

      {/* Alfinete vermelho no topo */}
      <div
        className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 w-5 h-5 rounded-full shadow-md border border-black/40"
        style={{
          background: 'radial-gradient(circle at 35% 30%, #e05252 0%, #8f1d1d 65%, #4a0c0c 100%)',
        }}
      />

      <div
        className={`evidence-shadow rounded-xs overflow-hidden border ${
          isPhoto
            ? 'bg-[#efe6d5] border-[#bfa986] p-2.5 pb-3'
            : 'paper-sheet border-[#a9916a] p-3.5'
        }`}
      >
        <div className="flex items-center justify-between gap-1 mb-1.5">
          <span className="font-typewriter text-[9px] uppercase tracking-widest text-[#8f1d1d] bg-[#8f1d1d]/10 px-1.5 py-0.5 rounded-xs">
            {CATEGORY_LABELS[evidence.category]}
          </span>
          <span className="font-typewriter text-[9px] text-[#6d5742]">
            {evidence.pages.length} {evidence.pages.length === 1 ? 'pág.' : 'págs.'}
          </span>
        </div>

        {imageUrl && (
          <div className="mb-2 overflow-hidden rounded-xs border border-[#b39c76] bg-[#1a1410]">
            <img
              src={imageUrl}
              alt={evidence.title}
              draggable={false}
              className="w-full h-36 object-cover sepia-[0.22] contrast-[1.04]"
            />
          </div>
        )}

        <h4 className="font-display text-sm font-bold text-[#1f1812] leading-snug">
          {evidence.title}
        </h4>

        {evidence.summary && (
          <p className="text-xs text-[#4b3c2f] mt-1 line-clamp-3 leading-relaxed">
            {evidence.summary}
          </p>
        )}

        {/* Botão para examinar o dossiê */}
        <div className="mt-2.5 pt-2 border-t border-[#cdb68f] flex items-center">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              actions?.onInspectEvidence(evidence.id);
            }}
            className="nodrag flex-1 py-1.5 px-2 rounded-xs bg-[#261a12] hover:bg-[#3a281c] text-[#f3e8d2] font-typewriter text-[10px] uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#b89352]" />
            Examinar Dossiê
          </button>
        </div>
      </div>
    </div>
  );
};

/* =========================
 * 2. STICKY NOTE
 * ========================= */
export const StickyNoteNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const actions = data.actions as BoardNodeActions | undefined;
  const colorId = (data.colorId as string) || 'parchment';
  const palette = STICKY_COLORS.find((c) => c.id === colorId) ?? STICKY_COLORS[0];
  const remoteText = typeof data.text === 'string' ? data.text : '';
  const [text, setText] = useState(remoteText);

  useEffect(() => {
    setText(remoteText);
  }, [remoteText]);

  return (
    <div
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.border,
        color: palette.text,
      }}
      className={`relative w-full h-full min-w-[170px] min-h-[140px] rounded-xs border p-3 pt-4 evidence-shadow flex flex-col ${
        selected ? 'ring-2 ring-[#b89352]' : ''
      }`}
    >
      <NodeResizer
        minWidth={170}
        minHeight={140}
        isVisible={selected}
        lineClassName="!border-[#b89352]"
        handleClassName="!w-2.5 !h-2.5 !bg-[#b89352] !border-[#1f1812]"
        onResizeEnd={(_e, params) => {
          actions?.onResizeEnd(id, params.width, params.height, params.x, params.y);
        }}
      />
      <FourWayHandles />

      {/* Fita adesiva decorativa no topo */}
      <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-12 h-4 bg-[#f7efd8]/55 border border-[#c8b895]/40 rotate-[-1deg] pointer-events-none" />

      {selected && (
        <div className="nodrag absolute -top-9 left-0 right-0 flex items-center justify-between gap-1 px-2 py-1 rounded bg-[#1b130e]/95 border border-[#5a422e] shadow-lg z-30">
          <div className="flex items-center gap-1">
            {STICKY_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => actions?.onUpdateData(id, { colorId: c.id })}
                style={{ backgroundColor: c.bg }}
                className={`w-4 h-4 rounded-full border cursor-pointer ${
                  c.id === colorId ? 'border-white scale-110' : 'border-black/40'
                }`}
                title={c.label}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => actions?.onDeleteNode(id)}
            className="p-0.5 text-[#e3a3a3] hover:text-white cursor-pointer"
            title="Excluir nota"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text !== remoteText) {
            actions?.onUpdateData(id, { text });
          }
        }}
        placeholder="Escreva uma anotação..."
        className="nodrag nowheel w-full flex-1 bg-transparent resize-none focus:outline-none font-handwriting text-xl leading-snug placeholder:text-black/35"
      />
    </div>
  );
};

/* =========================
 * 3. PIN / MARCADOR VISUAL
 * ========================= */
export const PinNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const actions = data.actions as BoardNodeActions | undefined;
  const color = typeof data.color === 'string' ? data.color : PIN_COLORS[0].hex;
  const remoteLabel = typeof data.label === 'string' ? data.label : '';
  const [label, setLabel] = useState(remoteLabel);

  useEffect(() => {
    setLabel(remoteLabel);
  }, [remoteLabel]);

  return (
    <div className="relative flex flex-col items-center">
      <FourWayHandles />

      {selected && (
        <div className="nodrag absolute -top-10 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-1 rounded bg-[#1b130e]/95 border border-[#5a422e] shadow-lg z-30 whitespace-nowrap">
          {PIN_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => actions?.onUpdateData(id, { color: c.hex })}
              style={{ backgroundColor: c.hex }}
              className={`w-4 h-4 rounded-full border cursor-pointer ${
                c.hex === color ? 'border-white scale-110' : 'border-black/40'
              }`}
              title={c.label}
            />
          ))}
          <button
            type="button"
            onClick={() => actions?.onDeleteNode(id)}
            className="ml-1 p-0.5 text-[#e3a3a3] hover:text-white cursor-pointer"
            title="Excluir pin"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div
        className={`w-8 h-8 rounded-full border-2 border-[#f3e8d2]/80 shadow-lg flex items-center justify-center transition-transform ${
          selected ? 'scale-115 ring-2 ring-[#b89352]' : ''
        }`}
        style={{
          background: `radial-gradient(circle at 32% 28%, #ffffff77 0%, ${color} 55%, #120b08 100%)`,
        }}
      >
        <div className="w-2 h-2 rounded-full bg-white/40" />
      </div>

      <input
        type="text"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onBlur={() => {
          if (label !== remoteLabel) {
            actions?.onUpdateData(id, { label });
          }
        }}
        placeholder="MARCADOR"
        className="nodrag mt-1.5 px-2 py-0.5 w-32 text-center rounded-[1px] paper-label-strip text-[11px] font-typewriter uppercase tracking-wider placeholder:text-[#8c7a64] focus:outline-none focus:ring-1 focus:ring-[#b81c1c]"
      />
    </div>
  );
};

/* =========================
 * 4. TEXTO LIVRE (Etiqueta datilografada de papel sobre cortiça)
 * ========================= */
export const FreeTextNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const actions = data.actions as BoardNodeActions | undefined;
  const remoteText = typeof data.text === 'string' ? data.text : '';
  const rawColor = typeof data.color === 'string' ? data.color : '#1a1512';
  const color = rawColor.toLowerCase() === '#f3e8d2' ? '#1a1512' : rawColor;
  const fontSize = typeof data.fontSize === 'number' ? data.fontSize : 20;
  const [text, setText] = useState(remoteText);

  useEffect(() => {
    setText(remoteText);
  }, [remoteText]);

  return (
    <div
      className={`relative min-w-[160px] px-3 py-1.5 rounded-[1px] paper-label-strip ${
        selected ? 'ring-2 ring-[#b81c1c]' : ''
      }`}
    >
      <FourWayHandles />

      {selected && (
        <div className="nodrag absolute -top-11 left-0 flex items-center gap-1.5 px-2 py-1 rounded bg-[#2b1b10]/95 border border-[#6b492c] shadow-lg z-30 whitespace-nowrap">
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
              onClick={() => actions?.onUpdateData(id, { fontSize: opt.size })}
              className={`px-1.5 py-0.5 rounded text-[10px] font-typewriter cursor-pointer ${
                fontSize === opt.size
                  ? 'bg-[#d4a656] text-[#1a120d]'
                  : 'text-[#e8dcc2] hover:bg-[#3f2a1a]'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <div className="w-px h-4 bg-[#6b492c] mx-0.5" />
          {['#1a1512', '#9e1919', '#1e466b', '#225233', '#5c3818'].map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => actions?.onUpdateData(id, { color: hex })}
              style={{ backgroundColor: hex }}
              className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${
                color === hex ? 'border-white scale-115' : 'border-white/30'
              }`}
            />
          ))}
          <button
            type="button"
            onClick={() => actions?.onDeleteNode(id)}
            className="ml-1 p-0.5 text-[#f0b4b4] hover:text-white cursor-pointer"
            title="Excluir texto"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <textarea
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text !== remoteText) {
            actions?.onUpdateData(id, { text });
          }
        }}
        placeholder="ETIQUETA / TÍTULO..."
        style={{ color, fontSize: `${fontSize}px` }}
        className="nodrag nowheel bg-transparent font-typewriter leading-snug resize both min-w-[150px] focus:outline-none placeholder:text-[#8c7a64]"
      />
    </div>
  );
};

/* =========================
 * 5. AGRUPAMENTO VISUAL
 * ========================= */
export const GroupNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const actions = data.actions as BoardNodeActions | undefined;
  const colorId = (data.colorId as string) || 'brass';
  const theme = GROUP_COLORS.find((g) => g.id === colorId) ?? GROUP_COLORS[0];
  const remoteTitle = typeof data.title === 'string' ? data.title : 'Novo Agrupamento';
  const [title, setTitle] = useState(remoteTitle);

  useEffect(() => {
    setTitle(remoteTitle);
  }, [remoteTitle]);

  return (
    <div
      style={{
        borderColor: theme.border,
        backgroundColor: theme.bg,
      }}
      className={`relative w-full h-full min-w-[280px] min-h-[200px] rounded-md border-2 border-dashed ${
        selected ? 'shadow-[0_0_0_2px_rgba(184,147,82,0.5)]' : ''
      }`}
    >
      <NodeResizer
        minWidth={280}
        minHeight={200}
        isVisible={selected}
        lineClassName="!border-[#b89352]"
        handleClassName="!w-3 !h-3 !bg-[#b89352] !border-[#1a120d]"
        onResizeEnd={(_e, params) => {
          actions?.onResizeEnd(id, params.width, params.height, params.x, params.y);
        }}
      />
      <FourWayHandles />

      {/* Etiqueta de pasta datilografada no topo esquerdo */}
      <div
        style={{ borderColor: theme.border }}
        className="inline-flex items-center gap-2 px-3 py-1 -mt-4 ml-3 rounded-t-[2px] paper-label-strip border border-b-0"
      >
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => {
            if (title !== remoteTitle) {
              actions?.onUpdateData(id, { title });
            }
          }}
          className="nodrag bg-transparent font-typewriter text-xs uppercase tracking-widest text-[#1c1713] focus:outline-none w-44"
        />
        {selected && (
          <div className="nodrag flex items-center gap-1 pl-1.5 border-l border-[#b8a27c]">
            {GROUP_COLORS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => actions?.onUpdateData(id, { colorId: g.id })}
                style={{ backgroundColor: g.border }}
                className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${
                  g.id === colorId ? 'border-[#1c1713] scale-115' : 'border-black/30'
                }`}
                title={g.label}
              />
            ))}
            <button
              type="button"
              onClick={() => actions?.onDeleteNode(id)}
              className="ml-1 p-0.5 text-[#9e1919] hover:text-[#6b0f0f] cursor-pointer"
              title="Remover agrupamento"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const boardNodeTypes = {
  evidence: EvidenceNode,
  stickyNote: StickyNoteNode,
  pin: PinNode,
  freeText: FreeTextNode,
  group: GroupNode,
};

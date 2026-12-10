import React from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
} from '@xyflow/react';
import type { LineStyle } from '../../types';

export const StringEdge: React.FC<EdgeProps> = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}) => {
  const color = typeof data?.color === 'string' ? data.color : '#b81c1c';
  const lineStyle = (data?.lineStyle as LineStyle) || 'solid';
  const label = typeof data?.label === 'string' ? data.label : '';

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.16,
  });

  const strokeDasharray =
    lineStyle === 'dashed' ? '10 6' : lineStyle === 'dotted' ? '2 6' : undefined;

  return (
    <>
      {/* Sombra projetada do fio vermelho sobre a cortiça */}
      <path
        d={edgePath}
        fill="none"
        stroke="rgba(34, 14, 3, 0.5)"
        strokeWidth={selected ? 5.5 : 4}
        strokeDasharray={strokeDasharray}
        transform="translate(2, 5)"
        className="pointer-events-none"
      />
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: color,
          strokeWidth: selected ? 4 : 3,
          strokeDasharray,
          strokeLinecap: 'round',
        }}
      />
      {label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className={`paper-label-strip px-2.5 py-0.5 rounded-[1px] text-[11px] font-typewriter uppercase tracking-wider ${
              selected ? 'ring-2 ring-[#b81c1c]' : ''
            }`}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
};

export const boardEdgeTypes = {
  stringEdge: StringEdge,
};

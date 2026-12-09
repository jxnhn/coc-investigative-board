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
  const color = typeof data?.color === 'string' ? data.color : '#a62121';
  const lineStyle = (data?.lineStyle as LineStyle) || 'solid';
  const label = typeof data?.label === 'string' ? data.label : '';

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.22,
  });

  const strokeDasharray =
    lineStyle === 'dashed' ? '10 6' : lineStyle === 'dotted' ? '2 6' : undefined;

  return (
    <>
      {/* Sombra sutil do fio sobre a cortiça */}
      <path
        d={edgePath}
        fill="none"
        stroke="rgba(0, 0, 0, 0.48)"
        strokeWidth={selected ? 5 : 3.5}
        strokeDasharray={strokeDasharray}
        transform="translate(0, 3)"
        className="pointer-events-none"
      />
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: color,
          strokeWidth: selected ? 3.5 : 2.5,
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
            className={`px-2 py-0.5 rounded-xs bg-[#f3e8d2] border text-[11px] font-typewriter text-[#1f1812] shadow-md ${
              selected ? 'border-[#8f1d1d] ring-1 ring-[#b89352]' : 'border-[#a68f68]'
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

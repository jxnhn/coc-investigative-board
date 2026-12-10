import React from 'react';
import { useViewport } from '@xyflow/react';
import type { UserRole } from '../../types';

export interface RemoteCursor {
  socketId: string;
  userId: string;
  name: string;
  role: UserRole;
  color: string;
  x: number;
  y: number;
  lastSeen: number;
}

interface RemoteCursorsProps {
  cursors: RemoteCursor[];
}

export const RemoteCursors: React.FC<RemoteCursorsProps> = ({ cursors }) => {
  const { x: viewportX, y: viewportY, zoom } = useViewport();

  if (cursors.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-25 overflow-hidden">
      {cursors.map((cursor) => {
        const screenX = cursor.x * zoom + viewportX;
        const screenY = cursor.y * zoom + viewportY;

        return (
          <div
            key={cursor.socketId}
            style={{
              transform: `translate3d(${screenX}px, ${screenY}px, 0)`,
              transition: 'transform 70ms linear',
            }}
            className="absolute top-0 left-0 will-change-transform"
          >
            {/* Ponteiro SVG com contorno claro para destaque sobre cortiça e papel */}
            <svg
              width="20"
              height="22"
              viewBox="0 0 20 22"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.55)]"
            >
              <path
                d="M2.5 2L17 11.2L10.3 12.6L7.4 19.5L2.5 2Z"
                fill={cursor.color}
                stroke="#faf6ec"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>

            {/* Etiqueta com o nome do investigador */}
            <div
              style={{ backgroundColor: cursor.color }}
              className="ml-3.5 -mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] border border-[#faf6ec]/85 shadow-md whitespace-nowrap"
            >
              <span className="font-typewriter text-[10px] tracking-wide text-[#faf6ec] leading-none">
                {cursor.name}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

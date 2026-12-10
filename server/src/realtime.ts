import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { config } from './config.js';
import { verifyTokenAndLoadUser } from './middleware/auth.js';
import {
  batchMoveBoardNodes,
  createBoardEdge,
  createBoardNode,
  deleteBoardEdge,
  deleteBoardNode,
  setBoardTitle,
  updateBoardEdge,
  updateBoardNode,
} from './services/boardService.js';
import type { AuthUser } from './types.js';

let ioInstance: Server | null = null;

interface PresenceEntry {
  userId: string;
  name: string;
  role: AuthUser['role'];
  socketCount: number;
}

const onlineUsers = new Map<string, PresenceEntry>();

const CURSOR_PALETTE = [
  '#b81c1c', // vermelho
  '#1e4d73', // azul marinho
  '#235c3a', // verde escuro
  '#6e2c6b', // vinho/roxo
  '#1b636b', // petróleo
  '#241e1a', // carvão
];

function colorForUser(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return CURSOR_PALETTE[hash % CURSOR_PALETTE.length];
}

function broadcastPresence(io: Server): void {
  const users = Array.from(onlineUsers.values()).map(({ userId, name, role }) => ({
    userId,
    name,
    role,
  }));
  io.to('board').emit('presence:update', { users });
}

export function initRealtime(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: config.clientOrigin,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token =
      typeof socket.handshake.auth?.token === 'string'
        ? socket.handshake.auth.token
        : typeof socket.handshake.query?.token === 'string'
          ? socket.handshake.query.token
          : '';
    if (!token) {
      next(new Error('Autenticação obrigatória para WebSocket.'));
      return;
    }
    const user = verifyTokenAndLoadUser(token);
    if (!user) {
      next(new Error('Token inválido ou expirado.'));
      return;
    }
    socket.data.user = user;
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as AuthUser;
    socket.join('board');
    if (user.role === 'keeper') {
      socket.join('keeper');
    }

    const existing = onlineUsers.get(user.id);
    if (existing) {
      existing.socketCount += 1;
    } else {
      onlineUsers.set(user.id, {
        userId: user.id,
        name: user.name,
        role: user.role,
        socketCount: 1,
      });
    }
    broadcastPresence(io);

    socket.on('board:title:update', (payload, ack) => {
      try {
        const title = setBoardTitle(typeof payload?.title === 'string' ? payload.title : '');
        io.to('board').emit('board:title:updated', { title });
        ack?.({ title });
      } catch (err) {
        console.error('socket board:title:update error:', err);
        ack?.({ error: 'Erro ao atualizar título do quadro.' });
      }
    });

    socket.on('board:node:create', (payload, ack) => {
      try {
        const node = createBoardNode(payload, user.id);
        if (!node) {
          ack?.({ error: 'Não foi possível criar o elemento no quadro.' });
          return;
        }
        io.to('board').emit('board:node:created', node);
        ack?.({ node });
      } catch (err) {
        console.error('socket board:node:create error:', err);
        ack?.({ error: 'Erro interno ao criar elemento.' });
      }
    });

    // Movimento efêmero durante o drag (sem escrever no SQLite a cada frame)
    socket.on('board:node:drag', (payload: { moves: Array<{ id: string; position: { x: number; y: number } }> }) => {
      if (!Array.isArray(payload?.moves) || payload.moves.length === 0) return;
      socket.to('board').emit('board:node:dragged', { moves: payload.moves, by: user.id });
    });

    socket.on('board:node:move', (payload, ack) => {
      try {
        const moves = Array.isArray(payload?.moves) ? payload.moves : [];
        if (moves.length === 0) {
          ack?.({ nodes: [] });
          return;
        }
        const nodes = batchMoveBoardNodes(moves);
        socket.to('board').emit('board:nodes:moved', { nodes });
        ack?.({ nodes });
      } catch (err) {
        console.error('socket board:node:move error:', err);
        ack?.({ error: 'Erro ao salvar posição.' });
      }
    });

    socket.on('board:node:update', (payload, ack) => {
      try {
        if (!payload?.id) {
          ack?.({ error: 'ID inválido.' });
          return;
        }
        const node = updateBoardNode(payload.id, payload.patch ?? {});
        if (!node) {
          ack?.({ error: 'Elemento não encontrado.' });
          return;
        }
        io.to('board').emit('board:node:updated', node);
        ack?.({ node });
      } catch (err) {
        console.error('socket board:node:update error:', err);
        ack?.({ error: 'Erro ao atualizar elemento.' });
      }
    });

    socket.on('board:node:delete', (payload, ack) => {
      try {
        if (!payload?.id) {
          ack?.({ error: 'ID inválido.' });
          return;
        }
        const deleted = deleteBoardNode(payload.id);
        if (deleted) {
          io.to('board').emit('board:node:deleted', { id: payload.id });
        }
        ack?.({ deleted });
      } catch (err) {
        console.error('socket board:node:delete error:', err);
        ack?.({ error: 'Erro ao remover elemento.' });
      }
    });

    socket.on('board:edge:create', (payload, ack) => {
      try {
        const edge = createBoardEdge(payload, user.id);
        if (!edge) {
          ack?.({ error: 'Não foi possível criar a conexão.' });
          return;
        }
        io.to('board').emit('board:edge:created', edge);
        ack?.({ edge });
      } catch (err) {
        console.error('socket board:edge:create error:', err);
        ack?.({ error: 'Erro ao criar conexão.' });
      }
    });

    socket.on('board:edge:update', (payload, ack) => {
      try {
        if (!payload?.id) {
          ack?.({ error: 'ID inválido.' });
          return;
        }
        const edge = updateBoardEdge(payload.id, payload.patch ?? {});
        if (!edge) {
          ack?.({ error: 'Conexão não encontrada.' });
          return;
        }
        io.to('board').emit('board:edge:updated', edge);
        ack?.({ edge });
      } catch (err) {
        console.error('socket board:edge:update error:', err);
        ack?.({ error: 'Erro ao atualizar conexão.' });
      }
    });

    socket.on('board:edge:delete', (payload, ack) => {
      try {
        if (!payload?.id) {
          ack?.({ error: 'ID inválido.' });
          return;
        }
        const deleted = deleteBoardEdge(payload.id);
        if (deleted) {
          io.to('board').emit('board:edge:deleted', { id: payload.id });
        }
        ack?.({ deleted });
      } catch (err) {
        console.error('socket board:edge:delete error:', err);
        ack?.({ error: 'Erro ao remover conexão.' });
      }
    });

    // Cursores colaborativos em tempo real (coordenadas do canvas)
    const cursorColor = colorForUser(user.id);
    socket.on('cursor:move', (payload: { x?: number; y?: number }) => {
      if (typeof payload?.x !== 'number' || typeof payload?.y !== 'number') return;
      socket.to('board').emit('cursor:moved', {
        socketId: socket.id,
        userId: user.id,
        name: user.name,
        role: user.role,
        color: cursorColor,
        x: payload.x,
        y: payload.y,
      });
    });

    socket.on('cursor:leave', () => {
      socket.to('board').emit('cursor:left', { socketId: socket.id });
    });

    socket.on('disconnect', () => {
      socket.to('board').emit('cursor:left', { socketId: socket.id });
      const entry = onlineUsers.get(user.id);
      if (entry) {
        entry.socketCount -= 1;
        if (entry.socketCount <= 0) {
          onlineUsers.delete(user.id);
        }
      }
      broadcastPresence(io);
    });
  });

  ioInstance = io;
  return io;
}

export function getIO(): Server | null {
  return ioInstance;
}

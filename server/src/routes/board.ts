import { Router } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { getIO } from '../realtime.js';
import {
  createBoardEdge,
  createBoardNode,
  deleteBoardEdge,
  deleteBoardNode,
  getBoardState,
  setBoardTitle,
  updateBoardEdge,
  updateBoardNode,
} from '../services/boardService.js';

export const boardRouter = Router();

boardRouter.use(requireAuth);

boardRouter.get('/', (_req, res) => {
  const state = getBoardState();
  res.json(state);
});

boardRouter.patch('/title', (req, res) => {
  const title = setBoardTitle(typeof req.body?.title === 'string' ? req.body.title : '');
  getIO()?.to('board').emit('board:title:updated', { title });
  res.json({ title });
});

boardRouter.post('/nodes', (req: AuthenticatedRequest, res) => {
  const node = createBoardNode(req.body, req.user!.id);
  if (!node) {
    res.status(400).json({ error: 'Dados inválidos ou evidência não liberada.' });
    return;
  }
  getIO()?.to('board').emit('board:node:created', node);
  res.status(201).json({ node });
});

boardRouter.patch('/nodes/:id', (req: AuthenticatedRequest, res) => {
  const node = updateBoardNode(String(req.params.id), req.body);
  if (!node) {
    res.status(404).json({ error: 'Elemento não encontrado.' });
    return;
  }
  getIO()?.to('board').emit('board:node:updated', node);
  res.json({ node });
});

boardRouter.delete('/nodes/:id', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const deleted = deleteBoardNode(id);
  if (!deleted) {
    res.status(404).json({ error: 'Elemento não encontrado.' });
    return;
  }
  getIO()?.to('board').emit('board:node:deleted', { id });
  res.json({ deleted: true });
});

boardRouter.post('/edges', (req: AuthenticatedRequest, res) => {
  const edge = createBoardEdge(req.body, req.user!.id);
  if (!edge) {
    res.status(400).json({ error: 'Não foi possível criar a conexão.' });
    return;
  }
  getIO()?.to('board').emit('board:edge:created', edge);
  res.status(201).json({ edge });
});

boardRouter.patch('/edges/:id', (req: AuthenticatedRequest, res) => {
  const edge = updateBoardEdge(String(req.params.id), req.body);
  if (!edge) {
    res.status(404).json({ error: 'Conexão não encontrada.' });
    return;
  }
  getIO()?.to('board').emit('board:edge:updated', edge);
  res.json({ edge });
});

boardRouter.delete('/edges/:id', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const deleted = deleteBoardEdge(id);
  if (!deleted) {
    res.status(404).json({ error: 'Conexão não encontrada.' });
    return;
  }
  getIO()?.to('board').emit('board:edge:deleted', { id });
  res.json({ deleted: true });
});

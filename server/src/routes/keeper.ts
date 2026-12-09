import { Router } from 'express';
import { requireAuth, requireKeeper, type AuthenticatedRequest } from '../middleware/auth.js';
import { getIO } from '../realtime.js';
import {
  createEvidence,
  deleteEvidence,
  getPublicEvidenceById,
  listKeeperEvidences,
  setEvidenceReleased,
  updateEvidence,
} from '../services/evidenceService.js';

export const keeperRouter = Router();

keeperRouter.use(requireAuth, requireKeeper);

keeperRouter.get('/evidences', (_req, res) => {
  const evidences = listKeeperEvidences();
  res.json({ evidences });
});

keeperRouter.post('/evidences', (req: AuthenticatedRequest, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    res.status(400).json({ error: 'Informe um título para a evidência.' });
    return;
  }

  const evidence = createEvidence({
    title,
    category: req.body?.category,
    summary: req.body?.summary,
    keeperNotes: req.body?.keeperNotes,
    pages: req.body?.pages,
  });

  res.status(201).json({ evidence });
});

keeperRouter.put('/evidences/:id', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    res.status(400).json({ error: 'Informe um título para a evidência.' });
    return;
  }

  const updated = updateEvidence(id, {
    title,
    category: req.body?.category,
    summary: req.body?.summary,
    keeperNotes: req.body?.keeperNotes,
    pages: req.body?.pages,
  });

  if (!updated) {
    res.status(404).json({ error: 'Evidência não encontrada.' });
    return;
  }

  // Se estiver liberada, envia versão pública sanitizada (sem keeperNotes) para os jogadores
  if (updated.isReleased) {
    const publicEvidence = getPublicEvidenceById(updated.id);
    if (publicEvidence) {
      getIO()?.to('board').emit('evidence:updated', { evidence: publicEvidence });
    }
  }

  res.json({ evidence: updated });
});

keeperRouter.patch('/evidences/:id/release', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const isReleased = Boolean(req.body?.isReleased);
  const result = setEvidenceReleased(id, isReleased);

  if (!result) {
    res.status(404).json({ error: 'Evidência não encontrada.' });
    return;
  }

  const io = getIO();
  if (io) {
    if (isReleased) {
      const publicEvidence = getPublicEvidenceById(id);
      if (publicEvidence) {
        io.to('board').emit('evidence:released', { evidence: publicEvidence });
      }
    } else {
      io.to('board').emit('evidence:hidden', {
        evidenceId: id,
        removedNodeIds: result.removedNodeIds,
      });
    }
  }

  res.json({ evidence: result.keeper });
});

keeperRouter.delete('/evidences/:id', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const result = deleteEvidence(id);
  if (!result.deleted) {
    res.status(404).json({ error: 'Evidência não encontrada.' });
    return;
  }

  getIO()?.to('board').emit('evidence:hidden', {
    evidenceId: id,
    removedNodeIds: result.removedNodeIds,
  });

  res.json({ deleted: true });
});

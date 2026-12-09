import { Router } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { listPublicEvidences, markEvidenceAsRead } from '../services/evidenceService.js';

export const evidencesRouter = Router();

evidencesRouter.use(requireAuth);

evidencesRouter.get('/', (req: AuthenticatedRequest, res) => {
  const evidences = listPublicEvidences(req.user!.id);
  res.json({ evidences });
});

evidencesRouter.post('/:id/read', (req: AuthenticatedRequest, res) => {
  const ok = markEvidenceAsRead(req.user!.id, String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'Evidência não disponível.' });
    return;
  }
  res.json({ read: true });
});

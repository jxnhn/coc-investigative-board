import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import './db.js';
import { initRealtime } from './realtime.js';
import { authRouter } from './routes/auth.js';
import { boardRouter } from './routes/board.js';
import { evidencesRouter } from './routes/evidences.js';
import { filesRouter } from './routes/files.js';
import { keeperRouter } from './routes/keeper.js';

const app = express();

app.use(
  cors({
    origin: config.clientOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', keeperConfigured: Boolean(config.keeperEmail) });
});

app.use('/api/auth', authRouter);
app.use('/api/files', filesRouter);
app.use('/api/keeper', keeperRouter);
app.use('/api/evidences', evidencesRouter);
app.use('/api/board', boardRouter);

// Tratamento de erros do Multer / JSON
app.use(
  (err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled server error:', err.message);
    res.status(400).json({ error: err.message || 'Erro na requisição.' });
  }
);

// Em produção, serve o build estático do frontend se existir
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const httpServer = http.createServer(app);
initRealtime(httpServer);

httpServer.listen(config.port, () => {
  console.log(`[ARKHAM API] Servidor ativo em http://localhost:${config.port}`);
  console.log(`[ARKHAM API] E-mail do Mestre (Keeper): ${config.keeperEmail}`);
});

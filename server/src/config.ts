import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');

/**
 * E-mail do Mestre (Keeper) marcado de forma hardcoded no backend.
 * Altere o valor abaixo (ou defina KEEPER_EMAIL no .env) para o seu e-mail.
 * Qualquer outro e-mail cadastrado receberá automaticamente o papel "player".
 */
export const HARDCODED_KEEPER_EMAIL = (
  process.env.KEEPER_EMAIL || 'jpedrosaraiva777@gmail.com'
).trim().toLowerCase();

export const config = {
  port: Number(process.env.PORT || 4000),
  jwtSecret: process.env.JWT_SECRET || 'arkham-confidential-dossier-secret-1926',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  keeperEmail: HARDCODED_KEEPER_EMAIL,
  dataDir: path.join(serverRoot, 'data'),
  dbPath: path.join(serverRoot, 'data', 'investigative_board.db'),
  uploadsDir: path.join(serverRoot, 'uploads'),
  maxUploadSizeBytes: 15 * 1024 * 1024, // 15 MB por arquivo
};

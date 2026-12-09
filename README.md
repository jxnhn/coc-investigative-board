# Investigative Board — Call of Cthulhu

Aplicação web colaborativa de quadro de investigação para campanhas de **Call of Cthulhu**, com estética policial/ocultista das décadas de 1920 e 1930.

## Configurar o e-mail do Mestre (Keeper)

O papel de **Mestre** é controlado exclusivamente no backend pelo e-mail definido em:
- `server/src/config.ts` (`HARDCODED_KEEPER_EMAIL`, padrão: `mestre@arkham.org`)
- ou pela variável `KEEPER_EMAIL` em `server/.env` (use `server/.env.example` como referência).

Qualquer outro e-mail cadastrado recebe automaticamente o papel de **Jogador (Investigador)**.

## Como executar

```bash
npm install
npm run dev
```

- **Frontend (Vite)**: `http://localhost:5173`
- **Backend (API + Socket.IO)**: `http://localhost:4000`

### Build de produção

```bash
npm run build
npm start
```

Quando o build do frontend existir em `client/dist`, o próprio servidor Express serve toda a aplicação na porta `4000`.

## Estrutura

- `server/` — Node.js + Express + SQLite nativo (`node:sqlite`) + Socket.IO + upload protegido de arquivos (`server/uploads/`).
- `client/` — React + TypeScript + Tailwind CSS + `@xyflow/react` (quadro interativo) + `page-flip` (StPageFlip para dossiê folheável).

import React, { useState } from 'react';
import { Eye, EyeOff, FileKey2, Feather, ShieldAlert } from 'lucide-react';
import { api, setStoredToken } from '../api';
import type { AuthUser } from '../types';

interface AuthViewProps {
  onAuthenticated: (user: AuthUser, token: string) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result =
        mode === 'register'
          ? await api.register({ name, email, password })
          : await api.login({ email, password });
      setStoredToken(result.token);
      onAuthenticated(result.user, result.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na autenticação.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen w-full board-surface flex items-center justify-center p-6 relative overflow-hidden">
      {/* Detalhes atmosféricos sutis de escrivaninha */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(184, 147, 82, 0.08), transparent 45%), radial-gradient(circle at 80% 80%, rgba(143, 29, 29, 0.12), transparent 50%)',
        }}
      />

      <div className="relative w-full max-w-md">
        {/* Aba superior da pasta de arquivo */}
        <div className="inline-flex items-center gap-2 px-5 py-1.5 rounded-t-md bg-[#cbb58d] text-[#2a1f16] border-t border-x border-[#9f865d] font-typewriter text-xs tracking-widest uppercase shadow-md ml-4">
          <FileKey2 className="w-3.5 h-3.5 text-[#8f1d1d]" />
          ARQUIVO Nº 1926-ARKHAM
        </div>

        {/* Pasta / Dossiê de acesso */}
        <div className="paper-sheet rounded-md rounded-tl-none border border-[#9f865d] p-8 evidence-shadow relative">
          <div className="absolute top-5 right-5 stamp-confidential text-[10px] text-[#8f1d1d]">
            CONFIDENCIAL
          </div>

          <div className="mb-6">
            <p className="font-typewriter text-[11px] uppercase tracking-[0.2em] text-[#6d5742]">
              Call of Cthulhu • Mesa Investigativa
            </p>
            <h1 className="font-display text-3xl font-bold text-[#1f1812] mt-1 leading-tight">
              Quadro de Investigação
            </h1>
            <p className="text-sm text-[#544435] mt-1.5">
              Identifique-se para acessar o arquivo do caso e colaborar no mural de evidências.
            </p>
          </div>

          <div className="flex border-b border-[#b9a17a] mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 pb-2.5 font-typewriter text-xs uppercase tracking-wider transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'border-b-2 border-[#8f1d1d] text-[#8f1d1d] font-bold'
                  : 'text-[#6c5845] hover:text-[#2a1f16]'
              }`}
            >
              Entrar no Arquivo
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 pb-2.5 font-typewriter text-xs uppercase tracking-wider transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'border-b-2 border-[#8f1d1d] text-[#8f1d1d] font-bold'
                  : 'text-[#6c5845] hover:text-[#2a1f16]'
              }`}
            >
              Novo Registro
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block font-typewriter text-xs uppercase tracking-wider text-[#4a3a2c] mb-1">
                  Nome do Investigador
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Det. Arthur Pendelton"
                  className="w-full px-3.5 py-2.5 bg-[#faf4e8] border border-[#b39b74] rounded text-[#1f1812] placeholder-[#947f64] focus:outline-none focus:border-[#8f1d1d] focus:ring-1 focus:ring-[#8f1d1d]"
                />
              </div>
            )}

            <div>
              <label className="block font-typewriter text-xs uppercase tracking-wider text-[#4a3a2c] mb-1">
                E-mail
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="investigador@arkham.org"
                className="w-full px-3.5 py-2.5 bg-[#faf4e8] border border-[#b39b74] rounded text-[#1f1812] placeholder-[#947f64] focus:outline-none focus:border-[#8f1d1d] focus:ring-1 focus:ring-[#8f1d1d]"
              />
            </div>

            <div>
              <label className="block font-typewriter text-xs uppercase tracking-wider text-[#4a3a2c] mb-1">
                Senha
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 pr-10 bg-[#faf4e8] border border-[#b39b74] rounded text-[#1f1812] placeholder-[#947f64] focus:outline-none focus:border-[#8f1d1d] focus:ring-1 focus:ring-[#8f1d1d]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6c5845] hover:text-[#1f1812] p-1 cursor-pointer"
                  aria-label="Alternar visibilidade da senha"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 p-3 rounded bg-[#8f1d1d]/10 border border-[#8f1d1d]/40 text-[#7a1616] text-sm">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 bg-[#261a12] hover:bg-[#38261a] disabled:opacity-60 text-[#f3e8d2] font-typewriter text-xs uppercase tracking-[0.16em] rounded border border-[#5a412d] shadow flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Feather className="w-4 h-4 text-[#b89352]" />
              {loading
                ? 'Verificando Credenciais...'
                : mode === 'register'
                  ? 'Registrar Credencial'
                  : 'Abrir Dossiê'}
            </button>
          </form>

          <p className="mt-5 pt-4 border-t border-[#cbb58d] text-xs text-[#6a5643] leading-relaxed">
            O acesso de <strong>Mestre (Keeper)</strong> é atribuído exclusivamente pelo servidor ao
            e-mail configurado em <code className="font-mono text-[11px]">server/src/config.ts</code>.
          </p>
        </div>
      </div>
    </div>
  );
};

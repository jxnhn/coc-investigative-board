import React, { useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from './api';
import { AuthView } from './components/AuthView';
import { InvestigationBoard } from './components/board/InvestigationBoard';
import { KeeperPanel } from './components/KeeperPanel';
import { connectSocket, disconnectSocket } from './socket';
import type { AuthUser } from './types';

export const App: React.FC = () => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [booting, setBooting] = useState(true);
  const [view, setView] = useState<'board' | 'keeper'>('board');

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setBooting(false);
      return;
    }

    api
      .me()
      .then(({ user: loadedUser }) => {
        setUser(loadedUser);
        setView(loadedUser.role === 'keeper' ? 'keeper' : 'board');
        connectSocket(token);
      })
      .catch(() => {
        setStoredToken(null);
      })
      .finally(() => {
        setBooting(false);
      });

    return () => {
      disconnectSocket();
    };
  }, []);

  function handleAuthenticated(authenticatedUser: AuthUser, token: string) {
    setUser(authenticatedUser);
    setView(authenticatedUser.role === 'keeper' ? 'keeper' : 'board');
    connectSocket(token);
  }

  function handleLogout() {
    disconnectSocket();
    setStoredToken(null);
    setUser(null);
    setView('board');
  }

  if (booting) {
    return (
      <div className="min-h-screen w-full board-surface flex items-center justify-center">
        <p className="font-typewriter text-sm uppercase tracking-[0.2em] text-[#cbb58d]">
          Abrindo arquivos confidenciais...
        </p>
      </div>
    );
  }

  if (!user) {
    return <AuthView onAuthenticated={handleAuthenticated} />;
  }

  if (user.role === 'keeper' && view === 'keeper') {
    return (
      <KeeperPanel
        user={user}
        onOpenBoard={() => setView('board')}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <InvestigationBoard
      user={user}
      onOpenKeeperPanel={user.role === 'keeper' ? () => setView('keeper') : undefined}
      onLogout={handleLogout}
    />
  );
};

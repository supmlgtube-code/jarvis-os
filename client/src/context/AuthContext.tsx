import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { ownerLogin, setOwnerToken, getOwnerToken } from '../api/api';

interface AuthCtx {
  isOwner: boolean;
  loading: boolean;
  login: (password: string) => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Restore token from localStorage
    const t = getOwnerToken();
    if (t) setIsOwner(true);
    setLoading(false);
  }, []);

  async function login(password: string) {
    const { token } = await ownerLogin(password);
    setOwnerToken(token);
    setIsOwner(true);
  }

  function logout() {
    setOwnerToken(null);
    setIsOwner(false);
  }

  return <Ctx.Provider value={{ isOwner, loading, login, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}

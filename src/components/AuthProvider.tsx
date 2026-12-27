'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { SafeClientAccount, SessionUser, TopicConfig, WalletTransaction } from '@/types/domain';

interface AuthContextValue {
  user: SessionUser | null;
  client: SafeClientAccount | null;
  topics: TopicConfig[];
  transactions: WalletTransaction[];
  loading: boolean;
  refresh: () => Promise<void>;
  setClient: (client: SafeClientAccount | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  client: null,
  topics: [],
  transactions: [],
  loading: true,
  refresh: async () => {},
  setClient: () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [client, setClient] = useState<SafeClientAccount | null>(null);
  const [topics, setTopics] = useState<TopicConfig[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      const data = await res.json();
      setUser(data.user ?? null);
      setClient(data.client ?? null);
      setTopics(Array.isArray(data.topics) ? data.topics : []);
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
    } catch {
      setUser(null);
      setClient(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setClient(null);
    setTopics([]);
    setTransactions([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, client, topics, transactions, loading, refresh, setClient, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

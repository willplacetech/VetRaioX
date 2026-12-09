import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { SessionUser } from "@vet/shared";
import { api, clearTokens, setTokens } from "../api/client";

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: SessionUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function storageKey(path: string): string {
  return `vetxray_${path.replace(/[^a-zA-Z0-9]/g, "_")}`;
}

function getFromStorage<T>(path: string, defaultValue: T): T {
  try {
    const data = sessionStorage.getItem(storageKey(path));
    if (data === null) return defaultValue;
    return JSON.parse(data) as T;
  } catch {
    return defaultValue;
  }
}

function setToStorage<T>(path: string, data: T): void {
  try {
    sessionStorage.setItem(storageKey(path), JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const me = await api.auth.me();
        if (active) setUser(me);
      } catch {
        if (active) {
          const cached = getFromStorage<SessionUser>("auth/me", undefined as any);
          if (cached !== undefined) setUser(cached);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.auth.login(email, password);
    setTokens(res.tokens.accessToken, res.tokens.refreshToken);
    setUser(res.user);
    setToStorage("auth/login", { user: res.user, tokens: res.tokens });
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } catch {
      /* ignora erro de rede no logout */
    } finally {
      clearTokens();
      setUser(null);
      sessionStorage.removeItem("vetxray_auth_state");
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro do AuthProvider");
  return ctx;
}

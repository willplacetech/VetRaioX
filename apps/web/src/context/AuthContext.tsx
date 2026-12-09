import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { SessionUser, UserRole } from "@vet/shared";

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

function makeMockUser(email: string): SessionUser {
  return {
    id: "1",
    companyId: "1",
    name: "Demo",
    email,
    role: "tecnico" as UserRole,
    phone: null,
    active: true,
    mustChangePassword: false,
    lastLoginAt: new Date().toISOString(),
  };
}

const MOCK_USERS: Record<string, SessionUser> = {
  "admin@vet.com": {
    id: "1",
    companyId: "1",
    name: "Admin",
    email: "admin@vet.com",
    role: "admin" as UserRole,
    phone: "(11) 99999-9999",
    active: true,
    mustChangePassword: false,
    lastLoginAt: new Date().toISOString(),
  },
  "user@vet.com": {
    id: "2",
    companyId: "1",
    name: "Usuário Teste",
    email: "user@vet.com",
    role: "tecnico" as UserRole,
    phone: "(11) 88888-8888",
    active: true,
    mustChangePassword: false,
    lastLoginAt: new Date().toISOString(),
  },
};

function isDemoMode(): boolean {
  try {
    const envDemo = import.meta.env.VITE_DEMO_MODE === "true";
    if (envDemo) return true;
    const stored = typeof sessionStorage !== "undefined"
      ? sessionStorage.getItem("vetxray_demo_mode") === "true"
      : false;
    if (stored) return true;
    return false;
  } catch {
    return false;
  }
}

function fetchAuthMe(baseUrl: string): Promise<SessionUser | null> {
  return fetch(`${baseUrl}/auth/me`, { credentials: "include" }).then((r) => {
    if (!r.ok) throw new Error("sem token");
    return r.json();
  });
}

function fetchAuthLogin(baseUrl: string, body: { email: string; password: string }): Promise<{ tokens: { accessToken: string; refreshToken: string }; user: SessionUser }> {
  return fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "include",
  }).then((r) => {
    if (!r.ok) throw new Error("login failed");
    return r.json();
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    ;(async () => {
      try {
        if (isDemoMode()) {
          const cached = getFromStorage<SessionUser>("auth/me", null as any);
          if (cached !== null) {
            setUser(cached);
            setLoading(false);
          }
        } else {
          const base = import.meta.env.VITE_API_BASE_URL ?? "";
          if (base) {
            const me = await fetchAuthMe(base);
            if (active && me?.id) setUser(me);
          }
        }
      } catch (e) {
        if (active && isDemoMode()) {
          const mockUser =
            MOCK_USERS["user@vet.com"] ??
            makeMockUser("user@vet.com");
          setUser(mockUser);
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
    if (isDemoMode()) {
      const mockUser = MOCK_USERS[email] ?? makeMockUser(email);
      setUser(mockUser);
      setToStorage("auth/login", { user: mockUser, tokens: { accessToken: "demo", refreshToken: "demo" } });
      return;
    }
    const base = import.meta.env.VITE_API_BASE_URL ?? "";
    if (!base) {
      const mockUser = makeMockUser(email);
      setUser(mockUser);
      setToStorage("auth/login", { user: mockUser } as any);
      return;
    }
    const res = await fetchAuthLogin(base, { email, password });
    setUser(res.user);
    setToStorage("auth/login", { user: res.user, tokens: res.tokens });
  }, []);

  const logout = useCallback(async () => {
    setUser(null);
    sessionStorage.removeItem("vetxray_auth_state");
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

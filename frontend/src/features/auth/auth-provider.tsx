import {
  AuthContext,
  type AuthResponse,
  type AuthUser,
} from "@/features/auth/auth-context";
import { api, UNAUTHORIZED_EVENT } from "@/services/api-client";
import { useCallback, useEffect, useMemo, useState } from "react";

const toAuthUser = (result: AuthResponse): AuthUser => ({
  ...result.user,
  roles: result.roles,
  permissions: result.permissions,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void api<AuthResponse>("/me")
      .then((result) => {
        if (active) setUser(toAuthUser(result));
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Session expirée côté serveur (401 sur n'importe quel appel) : retour à l'écran de connexion.
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const login = useCallback(
    async (credentials: {
      email: string;
      password: string;
      remember?: boolean;
    }) => {
      const result = await api<AuthResponse>("/login", {
        method: "POST",
        csrf: true,
        body: JSON.stringify({
          ...credentials,
          remember: credentials.remember ?? false,
        }),
      });
      setUser(toAuthUser(result));
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api<void>("/logout", { method: "POST", csrf: true });
    } finally {
      setUser(null);
    }
  }, []);

  const refresh = useCallback(async () => {
    const result = await api<AuthResponse>("/me");
    setUser(toAuthUser(result));
  }, []);

  const setFromResponse = useCallback((result: AuthResponse) => {
    setUser(toAuthUser(result));
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, logout, refresh, setFromResponse }),
    [user, loading, login, logout, refresh, setFromResponse],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

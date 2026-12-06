import { AuthContext, type AuthUser } from "@/features/auth/auth-context";
import { api } from "@/services/api-client";
import { useCallback, useEffect, useState } from "react";

type AuthResponse = {
  user: Omit<AuthUser, "roles" | "permissions">;
  roles: string[];
  permissions: string[];
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void api<AuthResponse>("/me")
      .then((result) => {
        if (active) {
          setUser({
            ...result.user,
            roles: result.roles,
            permissions: result.permissions,
          });
        }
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
      setUser({
        ...result.user,
        roles: result.roles,
        permissions: result.permissions,
      });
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

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

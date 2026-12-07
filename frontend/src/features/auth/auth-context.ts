import { createContext } from "react";

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  avatar_path?: string | null;
  department_id?: number | null;
  department?: { id: number; name: string; code: string } | null;
  last_login_at?: string | null;
  roles: string[];
  permissions: string[];
};

/** Réponse de GET /api/me (et de POST /api/login, POST /api/me) */
export type AuthResponse = {
  user: Omit<AuthUser, "roles" | "permissions">;
  roles: string[];
  permissions: string[];
};

export type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  login: (credentials: {
    email: string;
    password: string;
    remember?: boolean;
  }) => Promise<void>;
  logout: () => Promise<void>;
  /** Recharge l'utilisateur (après modification du profil, des rôles…). */
  refresh: () => Promise<void>;
  /** Remplace l'utilisateur courant par une réponse /api/me déjà obtenue. */
  setFromResponse: (response: AuthResponse) => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

import { createContext } from "react";

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  avatar_path?: string | null;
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
};

export const AuthContext = createContext<AuthContextValue | null>(null);

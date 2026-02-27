import { createContext, useContext } from "react";

export interface AuthConfig {
  type: "none" | "apikey" | "bearer" | "basic";
  headerName?: string;
  token?: string;
  username?: string;
  password?: string;
}

export interface AuthContextValue {
  auth: AuthConfig;
  setAuth: (auth: AuthConfig) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthContext.Provider");
  return ctx;
}

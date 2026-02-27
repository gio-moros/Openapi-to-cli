import { createContext, useContext } from "react";

export interface AppConfig {
  baseUrl?: string;
  outputFormat: "json" | "table" | "raw";
  verbose: boolean;
  customHeaders: Record<string, string>;
}

export const DEFAULT_CONFIG: AppConfig = {
  outputFormat: "json",
  verbose: false,
  customHeaders: {},
};

export interface ConfigContextValue {
  config: AppConfig;
  setConfig: (update: Partial<AppConfig>) => void;
}

export const ConfigContext = createContext<ConfigContextValue | null>(null);

export function useConfig(): ConfigContextValue {
  const ctx = useContext(ConfigContext);
  if (!ctx)
    throw new Error("useConfig must be used within ConfigContext.Provider");
  return ctx;
}

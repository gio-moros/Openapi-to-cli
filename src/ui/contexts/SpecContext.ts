import { createContext, useContext } from "react";
import type { ParsedApi } from "../../core/parser.js";
import type { OperationRegistry } from "../../core/registry.js";

export interface SpecContextValue {
  api: ParsedApi;
  registry: OperationRegistry;
}

export const SpecContext = createContext<SpecContextValue | null>(null);

export function useSpec(): SpecContextValue {
  const ctx = useContext(SpecContext);
  if (!ctx) throw new Error("useSpec must be used within SpecContext.Provider");
  return ctx;
}

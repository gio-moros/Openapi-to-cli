import type { LlmProvider } from "./types.js";
import { getDefaultProvider } from "./providers/index.js";

export interface AiProvider {
  name: string;
  isAvailable(): boolean;
  complete(system: string, prompt: string): Promise<string>;
}

export function getAvailableProvider(): AiProvider | null {
  const llm = getDefaultProvider();
  if (!llm) return null;

  return {
    name: llm.name,
    isAvailable: () => llm.isAvailable(),
    complete: async (system, prompt) => {
      return llm.complete([
        { role: "system", content: system },
        { role: "user", content: prompt },
      ], { maxTokens: 1024 });
    },
  };
}

export { getDefaultProvider, createProvider, parseModelString, listAvailableProviders } from "./providers/index.js";
export type { LlmProvider, LlmMessage, LlmOptions, ProviderConfig } from "./types.js";

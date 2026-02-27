import type { LlmProvider, ProviderConfig } from "../types.js";
import { AnthropicProvider } from "./anthropic.js";
import { OpenAIProvider } from "./openai.js";
import { GeminiProvider } from "./gemini.js";
import { OllamaProvider } from "./ollama.js";
import { OpenRouterProvider } from "./openrouter.js";

const DEFAULT_MODELS: Record<string, string> = {
  anthropic: "claude-sonnet-4-20250514",
  openai: "gpt-4o",
  gemini: "gemini-2.0-flash",
  ollama: "llama3.1",
  openrouter: "anthropic/claude-sonnet-4-20250514",
};

export function createProvider(config: ProviderConfig): LlmProvider {
  switch (config.provider) {
    case "anthropic":
      return new AnthropicProvider(config.apiKey, config.model);
    case "openai":
      return new OpenAIProvider({
        apiKey: config.apiKey,
        model: config.model,
        baseUrl: config.baseUrl,
      });
    case "gemini":
      return new GeminiProvider(config.apiKey, config.model);
    case "ollama":
      return new OllamaProvider(config.model, config.baseUrl);
    case "openrouter":
      return new OpenRouterProvider(config.apiKey, config.model);
    default:
      throw new Error(
        `Unknown provider: ${config.provider}. Available: ${listAvailableProviders().join(", ")}`
      );
  }
}

export function getDefaultProvider(): LlmProvider | null {
  if (process.env["ANTHROPIC_API_KEY"]) {
    return new AnthropicProvider();
  }
  if (process.env["OPENAI_API_KEY"]) {
    return new OpenAIProvider();
  }
  if (process.env["GEMINI_API_KEY"]) {
    return new GeminiProvider();
  }
  if (process.env["OPENROUTER_API_KEY"]) {
    return new OpenRouterProvider();
  }
  return null;
}

export function listAvailableProviders(): string[] {
  const providers: string[] = [];
  if (process.env["ANTHROPIC_API_KEY"]) providers.push("anthropic");
  if (process.env["OPENAI_API_KEY"]) providers.push("openai");
  if (process.env["GEMINI_API_KEY"]) providers.push("gemini");
  providers.push("ollama");
  if (process.env["OPENROUTER_API_KEY"]) providers.push("openrouter");
  return providers;
}

export function parseModelString(s: string): ProviderConfig {
  const parts = s.split("/");
  if (parts.length === 1) {
    const provider = parts[0]!;
    return {
      provider,
      model: DEFAULT_MODELS[provider] ?? provider,
    };
  }

  const provider = parts[0]!;
  const model = parts.slice(1).join("/");
  return { provider, model };
}

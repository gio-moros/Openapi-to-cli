import { OpenAIProvider } from "./openai.js";

const DEFAULT_MODEL = "anthropic/claude-sonnet-4-20250514";

export class OpenRouterProvider extends OpenAIProvider {
  constructor(apiKey?: string, model?: string) {
    super({
      name: "openrouter",
      apiKey: apiKey ?? process.env["OPENROUTER_API_KEY"],
      model: model ?? DEFAULT_MODEL,
      baseUrl: "https://openrouter.ai/api/v1",
    });
  }
}

import { OpenAIProvider } from "./openai.js";

const DEFAULT_HOST = "http://localhost:11434";

export class OllamaProvider extends OpenAIProvider {
  constructor(model?: string, host?: string) {
    const baseHost = host ?? process.env["OLLAMA_HOST"] ?? DEFAULT_HOST;
    super({
      name: "ollama",
      apiKey: "ollama",
      model: model ?? "llama3.1",
      baseUrl: `${baseHost}/v1`,
    });
  }

  override isAvailable(): boolean {
    return true;
  }
}

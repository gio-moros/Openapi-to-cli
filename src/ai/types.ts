export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmProvider {
  name: string;
  isAvailable(): boolean;
  complete(messages: LlmMessage[], options?: LlmOptions): Promise<string>;
  stream?(messages: LlmMessage[], options?: LlmOptions): AsyncIterable<string>;
}

export interface LlmOptions {
  model?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface ProviderConfig {
  provider: string;
  model: string;
  apiKey?: string;
  baseUrl?: string;
}

import type { LlmProvider, LlmMessage, LlmOptions } from "../types.js";

const DEFAULT_MODEL = "gpt-4o";

export class OpenAIProvider implements LlmProvider {
  name: string;
  private apiKey: string;
  private defaultModel: string;
  private baseUrl?: string;

  constructor(options?: {
    name?: string;
    apiKey?: string;
    model?: string;
    baseUrl?: string;
  }) {
    this.name = options?.name ?? "openai";
    this.apiKey = options?.apiKey ?? process.env["OPENAI_API_KEY"] ?? "";
    this.defaultModel = options?.model ?? DEFAULT_MODEL;
    this.baseUrl = options?.baseUrl;
  }

  isAvailable(): boolean {
    return !!this.apiKey;
  }

  async complete(messages: LlmMessage[], options?: LlmOptions): Promise<string> {
    const { default: OpenAI } = await import("openai");
    const client = new OpenAI({
      apiKey: this.apiKey,
      ...(this.baseUrl ? { baseURL: this.baseUrl } : {}),
    });

    const response = await client.chat.completions.create({
      model: options?.model ?? this.defaultModel,
      max_tokens: options?.maxTokens ?? 8192,
      temperature: options?.temperature ?? 0,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    });

    return response.choices[0]?.message?.content ?? "";
  }

  async *stream(messages: LlmMessage[], options?: LlmOptions): AsyncIterable<string> {
    const { default: OpenAI } = await import("openai");
    const client = new OpenAI({
      apiKey: this.apiKey,
      ...(this.baseUrl ? { baseURL: this.baseUrl } : {}),
    });

    const stream = await client.chat.completions.create({
      model: options?.model ?? this.defaultModel,
      max_tokens: options?.maxTokens ?? 8192,
      temperature: options?.temperature ?? 0,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      stream: true,
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) yield delta;
    }
  }
}

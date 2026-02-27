import type { LlmProvider, LlmMessage, LlmOptions } from "../types.js";

const DEFAULT_MODEL = "gemini-2.0-flash";

export class GeminiProvider implements LlmProvider {
  name = "gemini";
  private apiKey: string;
  private defaultModel: string;

  constructor(apiKey?: string, model?: string) {
    this.apiKey = apiKey ?? process.env["GEMINI_API_KEY"] ?? "";
    this.defaultModel = model ?? DEFAULT_MODEL;
  }

  isAvailable(): boolean {
    return !!this.apiKey;
  }

  async complete(messages: LlmMessage[], options?: LlmOptions): Promise<string> {
    const { GoogleGenerativeAI } = await import("@google/generative-ai");
    const genAI = new GoogleGenerativeAI(this.apiKey);

    const model = genAI.getGenerativeModel({
      model: options?.model ?? this.defaultModel,
    });

    const systemMessages = messages.filter((m) => m.role === "system");
    const nonSystemMessages = messages.filter((m) => m.role !== "system");

    const systemInstruction = systemMessages.map((m) => m.content).join("\n\n") || undefined;

    const chat = model.startChat({
      systemInstruction,
      history: nonSystemMessages.slice(0, -1).map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      generationConfig: {
        maxOutputTokens: options?.maxTokens ?? 8192,
        temperature: options?.temperature ?? 0,
      },
    });

    const lastMessage = nonSystemMessages[nonSystemMessages.length - 1];
    const result = await chat.sendMessage(lastMessage?.content ?? "");
    return result.response.text();
  }
}

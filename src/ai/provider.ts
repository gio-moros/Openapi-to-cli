export interface AiProvider {
  name: string;
  isAvailable(): boolean;
  complete(system: string, prompt: string): Promise<string>;
}

export function getAvailableProvider(): AiProvider | null {
  if (process.env["ANTHROPIC_API_KEY"]) {
    return {
      name: "anthropic",
      isAvailable: () => true,
      complete: async (system, prompt) => {
        const { default: Anthropic } = await import("@anthropic-ai/sdk");
        const client = new Anthropic({
          apiKey: process.env["ANTHROPIC_API_KEY"],
        });
        const msg = await client.messages.create({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 1024,
          system,
          messages: [{ role: "user", content: prompt }],
        });
        return msg.content[0]?.type === "text" ? msg.content[0].text : "";
      },
    };
  }

  return null;
}

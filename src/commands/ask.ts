import { registerCommand } from "./registry.js";
import type { CommandContext, CommandOutput } from "./registry.js";

registerCommand({
  name: "ask",
  aliases: ["ai", "q"],
  description: "AI-powered natural language query to find and call endpoints",
  usage: '/ask "list all available pets"\n/ask "create a new account for user john@example.com"',
  execute: async (
    args: string[],
    ctx: CommandContext
  ): Promise<CommandOutput[]> => {
    const query = args.join(" ");
    if (!query) {
      return [
        {
          type: "error",
          content:
            'Usage: /ask <natural language query>\nExample: /ask "list all available accounts"',
        },
      ];
    }

    // Check if AI provider is available
    const anthropicKey = process.env["ANTHROPIC_API_KEY"];
    const geminiKey = process.env["GEMINI_API_KEY"];

    if (!anthropicKey && !geminiKey) {
      // Fallback to fuzzy search
      const results = ctx.registry.search(query);
      if (results.length === 0) {
        return [
          {
            type: "info",
            content:
              "No matching endpoints found.\n\nTip: Set ANTHROPIC_API_KEY or GEMINI_API_KEY for AI-powered endpoint discovery.",
          },
        ];
      }

      const lines = [
        `Found ${results.length} matching endpoint(s) for "${query}":\n`,
      ];
      for (const op of results.slice(0, 8)) {
        const method = op.method.toUpperCase().padEnd(7);
        lines.push(
          `  ${method} ${op.path.padEnd(40)} ${op.summary || op.operationId}`
        );
      }
      lines.push(
        "\nTip: Use /call <operationId> to execute, or set an AI API key for smarter matching."
      );

      return [{ type: "text", content: lines.join("\n") }];
    }

    // AI-powered endpoint discovery
    try {
      const { findEndpoint } = await import("../ai/endpoint-finder.js");
      const result = await findEndpoint(query, ctx);
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return [{ type: "error", content: `AI query failed: ${msg}` }];
    }
  },
});

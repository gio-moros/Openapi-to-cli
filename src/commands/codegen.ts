import { registerCommand } from "./registry.js";
import type { CommandContext, CommandOutput } from "./registry.js";

registerCommand({
  name: "codegen",
  aliases: ["generate"],
  description: "Generate a client in any language from the spec",
  usage: "/codegen [--output ./api-client] [--lang typescript] [--provider anthropic/claude-sonnet-4-20250514]",
  execute: async (
    args: string[],
    ctx: CommandContext
  ): Promise<CommandOutput[]> => {
    let output = "./api-client";
    let lang = "typescript";
    let provider: string | undefined;

    for (let i = 0; i < args.length; i++) {
      if (args[i] === "--output" && i + 1 < args.length) {
        output = args[++i]!;
      } else if (args[i] === "--lang" && i + 1 < args.length) {
        lang = args[++i]!;
      } else if (args[i] === "--provider" && i + 1 < args.length) {
        provider = args[++i]!;
      }
    }

    try {
      const { generateClient } = await import("../codegen/generator.js");
      const providerConfig = provider
        ? (await import("../ai/providers/index.js")).parseModelString(provider)
        : undefined;

      await generateClient(ctx.api, ctx.registry, output, lang, providerConfig);
      return [
        {
          type: "success",
          content: `${lang} client generated successfully at: ${output}/`,
        },
      ];
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return [{ type: "error", content: `Code generation failed: ${msg}` }];
    }
  },
});

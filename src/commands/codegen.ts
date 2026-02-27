import { registerCommand } from "./registry.js";
import type { CommandContext, CommandOutput } from "./registry.js";

registerCommand({
  name: "codegen",
  aliases: ["generate"],
  description: "Generate a full TypeScript client from the spec",
  usage: "/codegen [--output ./api-client] [--format typescript]",
  execute: async (
    args: string[],
    ctx: CommandContext
  ): Promise<CommandOutput[]> => {
    let output = "./api-client";
    let format = "typescript";

    for (let i = 0; i < args.length; i++) {
      if (args[i] === "--output" && i + 1 < args.length) {
        output = args[++i]!;
      } else if (args[i] === "--format" && i + 1 < args.length) {
        format = args[++i]!;
      }
    }

    try {
      const { generateClient } = await import("../codegen/generator.js");
      await generateClient(ctx.api, ctx.registry, output, format);
      return [
        {
          type: "success",
          content: `Client generated successfully at: ${output}/`,
        },
      ];
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return [{ type: "error", content: `Code generation failed: ${msg}` }];
    }
  },
});

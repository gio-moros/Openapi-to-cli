import { registerCommand } from "./registry.js";
import type { CommandContext, CommandOutput } from "./registry.js";

registerCommand({
  name: "ui",
  aliases: ["frontend", "components"],
  description: "Generate frontend UI components from the spec",
  usage: "/ui [--output ./api-ui] [--framework react|vue|svelte] [--provider anthropic] [--crud-only]",
  execute: async (
    args: string[],
    ctx: CommandContext
  ): Promise<CommandOutput[]> => {
    let output = "./api-ui";
    let framework = "react";
    let provider: string | undefined;
    let crudOnly = false;
    const operations: string[] = [];

    for (let i = 0; i < args.length; i++) {
      if (args[i] === "--output" && i + 1 < args.length) {
        output = args[++i]!;
      } else if (args[i] === "--framework" && i + 1 < args.length) {
        framework = args[++i]!;
      } else if (args[i] === "--provider" && i + 1 < args.length) {
        provider = args[++i]!;
      } else if (args[i] === "--crud-only") {
        crudOnly = true;
      } else if (args[i] === "--operations" && i + 1 < args.length) {
        operations.push(...args[++i]!.split(",").map((s) => s.trim()));
      }
    }

    try {
      const { generateUi } = await import("../codegen/ui-generator.js");
      const providerConfig = provider
        ? (await import("../ai/providers/index.js")).parseModelString(provider)
        : undefined;

      await generateUi(ctx.api, ctx.registry, output, {
        framework,
        provider: providerConfig,
        operations: operations.length > 0 ? operations : undefined,
        crudOnly,
        onProgress: () => {},
      });

      return [
        {
          type: "success",
          content: `${framework} UI components generated at: ${output}/`,
        },
      ];
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return [{ type: "error", content: `UI generation failed: ${msg}` }];
    }
  },
});

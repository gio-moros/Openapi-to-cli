import { registerCommand } from "./registry.js";
import type { CommandContext, CommandOutput } from "./registry.js";
import type { Operation } from "../core/registry.js";

const METHOD_COLORS: Record<string, string> = {
  GET: "\x1b[32m",
  POST: "\x1b[34m",
  PUT: "\x1b[33m",
  PATCH: "\x1b[35m",
  DELETE: "\x1b[31m",
  HEAD: "\x1b[2m",
  OPTIONS: "\x1b[2m",
};
const RESET = "\x1b[0m";
const DIM = "\x1b[2m";
const BOLD = "\x1b[1m";
const UNDERLINE = "\x1b[4m";

function formatOperation(op: Operation): string {
  const method = op.method.toUpperCase().padEnd(7);
  const color = METHOD_COLORS[op.method.toUpperCase()] ?? "";
  const deprecated = op.deprecated ? ` ${DIM}[deprecated]${RESET}` : "";
  return `  ${color}${method}${RESET} ${DIM}${op.path.padEnd(40)}${RESET} ${op.summary || op.operationId}${deprecated}`;
}

registerCommand({
  name: "list",
  aliases: ["ls", "l"],
  description: "List all endpoints, optionally filtered by tag",
  usage: "/list [tag]",
  execute: async (
    args: string[],
    ctx: CommandContext
  ): Promise<CommandOutput[]> => {
    const filterTag = args[0];
    const grouped = ctx.registry.groupByTag();
    const lines: string[] = [];

    for (const [tag, ops] of Object.entries(grouped)) {
      if (filterTag && !tag.toLowerCase().includes(filterTag.toLowerCase()))
        continue;

      lines.push(`\n${BOLD}${UNDERLINE}${tag}${RESET}`);
      for (const op of ops) {
        lines.push(formatOperation(op));
      }
    }

    const total = ctx.registry.operations.length;
    const tagCount = filterTag
      ? Object.keys(grouped).filter((t) =>
          t.toLowerCase().includes(filterTag.toLowerCase())
        ).length
      : Object.keys(grouped).length;

    lines.push(
      `\n${DIM}${total} endpoints across ${tagCount} tags${RESET}`
    );

    return [{ type: "text", content: lines.join("\n") }];
  },
});

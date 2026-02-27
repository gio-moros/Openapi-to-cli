import { registerCommand } from "./registry.js";
import type { CommandContext, CommandOutput } from "./registry.js";
import type { OpenAPIV3 } from "openapi-types";

const GREEN = "\x1b[32m";
const BLUE = "\x1b[34m";
const YELLOW = "\x1b[33m";
const RED = "\x1b[31m";
const MAGENTA = "\x1b[35m";
const DIM = "\x1b[2m";
const BOLD = "\x1b[1m";
const RESET = "\x1b[0m";
const WHITE = "\x1b[37m";

const METHOD_COLORS: Record<string, string> = {
  GET: GREEN,
  POST: BLUE,
  PUT: YELLOW,
  PATCH: MAGENTA,
  DELETE: RED,
};

registerCommand({
  name: "describe",
  aliases: ["desc", "d", "info"],
  description: "Show detailed information about an endpoint",
  usage: "/describe <operationId>",
  execute: async (
    args: string[],
    ctx: CommandContext
  ): Promise<CommandOutput[]> => {
    const operationId = args[0];
    if (!operationId) {
      return [
        {
          type: "error",
          content: "Usage: /describe <operationId>\nTip: Use /list to see all operation IDs",
        },
      ];
    }

    const op = ctx.registry.findById(operationId);
    if (!op) {
      const matches = ctx.registry.search(operationId);
      if (matches.length > 0) {
        const suggestions = matches
          .slice(0, 5)
          .map((m) => `  - ${m.operationId}`)
          .join("\n");
        return [
          {
            type: "error",
            content: `Operation "${operationId}" not found. Did you mean:\n${suggestions}`,
          },
        ];
      }
      return [{ type: "error", content: `Operation "${operationId}" not found.` }];
    }

    const lines: string[] = [];
    const mc = METHOD_COLORS[op.method.toUpperCase()] ?? "";

    // Header
    lines.push(`\n${mc}${op.method.toUpperCase()}${RESET} ${BOLD}${op.path}${RESET}`);
    lines.push(`${DIM}Operation ID: ${op.operationId}${RESET}`);
    if (op.summary) lines.push(`${op.summary}`);
    if (op.description && op.description !== op.summary)
      lines.push(`${DIM}${op.description}${RESET}`);
    if (op.deprecated) lines.push(`${RED}[DEPRECATED]${RESET}`);

    // Parameters
    if (op.parameters.length > 0) {
      lines.push(`\n${BOLD}Parameters:${RESET}`);
      for (const p of op.parameters) {
        const req = p.required ? `${RED}*${RESET}` : " ";
        const type = p.schema?.type ?? "any";
        const enumValues = (p.schema as OpenAPIV3.SchemaObject | undefined)?.enum;
        const enumStr = enumValues
          ? ` ${DIM}[${enumValues.join(", ")}]${RESET}`
          : "";
        const desc = p.description ? `${DIM} — ${p.description}${RESET}` : "";
        lines.push(
          `  ${req} ${WHITE}${p.name.padEnd(22)}${RESET} ${DIM}${String(p.in).padEnd(8)}${RESET} ${DIM}${type}${RESET}${enumStr}${desc}`
        );
      }
    }

    // Request Body
    if (op.requestBody) {
      lines.push(`\n${BOLD}Request Body:${RESET}`);
      const req = op.requestBody.required ? `${RED}required${RESET}` : `${DIM}optional${RESET}`;
      lines.push(`  ${req}  ${DIM}${op.requestBody.contentType}${RESET}`);
      if (op.requestBody.schema) {
        formatSchema(op.requestBody.schema, lines, 2);
      }
    }

    // Responses
    if (op.responses.length > 0) {
      lines.push(`\n${BOLD}Responses:${RESET}`);
      for (const r of op.responses) {
        const statusColor = r.statusCode.startsWith("2")
          ? GREEN
          : r.statusCode.startsWith("4")
            ? YELLOW
            : r.statusCode.startsWith("5")
              ? RED
              : DIM;
        lines.push(`  ${statusColor}${r.statusCode}${RESET} ${r.description}`);
        if (r.schema) {
          formatSchema(r.schema, lines, 4);
        }
      }
    }

    // Security
    if (op.security.length > 0) {
      const schemes = op.security
        .flatMap((s) => Object.keys(s))
        .join(", ");
      lines.push(`\n${BOLD}Security:${RESET} ${schemes}`);
    }

    lines.push("");
    return [{ type: "text", content: lines.join("\n") }];
  },
});

function formatSchema(
  schema: OpenAPIV3.SchemaObject,
  lines: string[],
  indent: number
): void {
  const pad = " ".repeat(indent);

  if (schema.type === "object" && schema.properties) {
    const required = (schema.required as string[]) ?? [];
    for (const [name, propRaw] of Object.entries(schema.properties)) {
      const prop = propRaw as OpenAPIV3.SchemaObject;
      const req = required.includes(name) ? `${RED}*${RESET}` : " ";
      const type = prop.type ?? "any";
      const desc = prop.description ? `${DIM} — ${prop.description}${RESET}` : "";
      lines.push(
        `${pad}${req} ${WHITE}${name.padEnd(20)}${RESET} ${DIM}${type}${RESET}${desc}`
      );
    }
  } else if (schema.type === "array" && schema.items) {
    const items = schema.items as OpenAPIV3.SchemaObject;
    lines.push(
      `${pad}  ${DIM}Array of ${items.type ?? "object"}${RESET}`
    );
  } else if (schema.type) {
    lines.push(`${pad}  ${DIM}${schema.type}${RESET}`);
  }
}

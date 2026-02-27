import { registerCommand } from "./registry.js";
import type { CommandContext, CommandOutput } from "./registry.js";

registerCommand({
  name: "export",
  aliases: ["snippet", "gen"],
  description: "Generate code snippet for an operation",
  usage: "/export <operationId> [--format curl|fetch|axios]",
  execute: async (
    args: string[],
    ctx: CommandContext
  ): Promise<CommandOutput[]> => {
    if (args.length === 0) {
      return [
        {
          type: "error",
          content:
            "Usage: /export <operationId> [--format curl|fetch|axios]\nExample: /export listPets --format curl",
        },
      ];
    }

    const operationId = args[0]!;
    const op = ctx.registry.findById(operationId);
    if (!op) {
      return [
        { type: "error", content: `Operation "${operationId}" not found.` },
      ];
    }

    // Parse format flag
    let format = "curl";
    for (let i = 1; i < args.length; i++) {
      if (args[i] === "--format" && i + 1 < args.length) {
        format = args[++i]!;
      }
    }

    const baseUrl =
      ctx.config.baseUrl ?? ctx.api.servers[0]?.url ?? "https://api.example.com";
    const url = `${baseUrl}${op.path}`;

    switch (format) {
      case "curl":
        return [{ type: "text", content: generateCurl(op, url, ctx) }];
      case "fetch":
        return [{ type: "text", content: generateFetch(op, url, ctx) }];
      case "axios":
        return [{ type: "text", content: generateAxios(op, url, ctx) }];
      default:
        return [
          {
            type: "error",
            content: `Unknown format: ${format}. Options: curl, fetch, axios`,
          },
        ];
    }
  },
});

function generateCurl(
  op: { method: string; path: string; parameters: Array<{ name: string; in: string; required: boolean }>; requestBody?: { contentType: string } },
  url: string,
  ctx: CommandContext
): string {
  const lines = [`curl -X ${op.method.toUpperCase()} '${url}'`];

  lines.push(`  -H 'Accept: application/json'`);

  if (ctx.auth.type === "bearer" && ctx.auth.token) {
    lines.push(`  -H 'Authorization: Bearer ${ctx.auth.token}'`);
  } else if (ctx.auth.type === "apikey" && ctx.auth.headerName && ctx.auth.token) {
    lines.push(`  -H '${ctx.auth.headerName}: ${ctx.auth.token}'`);
  }

  if (op.requestBody) {
    lines.push(`  -H 'Content-Type: ${op.requestBody.contentType}'`);
    lines.push(`  -d '{}'`);
  }

  return lines.join(" \\\n");
}

function generateFetch(
  op: { method: string; path: string; requestBody?: { contentType: string } },
  url: string,
  ctx: CommandContext
): string {
  const headers: Record<string, string> = { Accept: "application/json" };

  if (ctx.auth.type === "bearer" && ctx.auth.token) {
    headers["Authorization"] = `Bearer ${ctx.auth.token}`;
  } else if (ctx.auth.type === "apikey" && ctx.auth.headerName && ctx.auth.token) {
    headers[ctx.auth.headerName] = ctx.auth.token;
  }

  if (op.requestBody) {
    headers["Content-Type"] = op.requestBody.contentType;
  }

  const headersStr = JSON.stringify(headers, null, 4)
    .split("\n")
    .map((l, i) => (i === 0 ? l : `  ${l}`))
    .join("\n");

  let code = `const response = await fetch('${url}', {\n`;
  code += `  method: '${op.method.toUpperCase()}',\n`;
  code += `  headers: ${headersStr},\n`;
  if (op.requestBody) {
    code += `  body: JSON.stringify({}),\n`;
  }
  code += `});\n\n`;
  code += `const data = await response.json();\nconsole.log(data);`;

  return code;
}

function generateAxios(
  op: { method: string; path: string; requestBody?: { contentType: string } },
  url: string,
  ctx: CommandContext
): string {
  const headers: Record<string, string> = { Accept: "application/json" };

  if (ctx.auth.type === "bearer" && ctx.auth.token) {
    headers["Authorization"] = `Bearer ${ctx.auth.token}`;
  } else if (ctx.auth.type === "apikey" && ctx.auth.headerName && ctx.auth.token) {
    headers[ctx.auth.headerName] = ctx.auth.token;
  }

  const headersStr = JSON.stringify(headers, null, 4)
    .split("\n")
    .map((l, i) => (i === 0 ? l : `  ${l}`))
    .join("\n");

  let code = `import axios from 'axios';\n\n`;
  code += `const { data } = await axios({\n`;
  code += `  method: '${op.method}',\n`;
  code += `  url: '${url}',\n`;
  code += `  headers: ${headersStr},\n`;
  if (op.requestBody) {
    code += `  data: {},\n`;
  }
  code += `});\n\nconsole.log(data);`;

  return code;
}

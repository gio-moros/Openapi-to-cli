import { registerCommand } from "./registry.js";
import type { CommandContext, CommandOutput } from "./registry.js";

registerCommand({
  name: "export",
  aliases: ["snippet", "gen"],
  description: "Generate code snippet for an operation",
  usage: "/export <operationId> [--format curl|fetch|axios] [--lang python|go|...]",
  execute: async (
    args: string[],
    ctx: CommandContext
  ): Promise<CommandOutput[]> => {
    if (args.length === 0) {
      return [
        {
          type: "error",
          content:
            "Usage: /export <operationId> [--format curl|fetch|axios] [--lang python]\nExample: /export listPets --format curl",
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

    // Parse flags
    let format = "curl";
    let lang: string | undefined;
    for (let i = 1; i < args.length; i++) {
      if (args[i] === "--format" && i + 1 < args.length) {
        format = args[++i]!;
      } else if (args[i] === "--lang" && i + 1 < args.length) {
        lang = args[++i]!;
      }
    }

    const baseUrl =
      ctx.config.baseUrl ?? ctx.api.servers[0]?.url ?? "https://api.example.com";
    const url = `${baseUrl}${op.path}`;

    // If --lang is specified and not a built-in format, use LLM to generate
    if (lang && !["curl", "fetch", "axios"].includes(lang)) {
      return generateLlmSnippet(op, url, lang, ctx);
    }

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
            content: `Unknown format: ${format}. Options: curl, fetch, axios (or use --lang for any language)`,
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

async function generateLlmSnippet(
  op: { method: string; path: string; operationId: string; summary?: string; parameters: Array<{ name: string; in: string; required: boolean; schema?: { type?: string } }>; requestBody?: { contentType: string; required: boolean } },
  url: string,
  lang: string,
  ctx: CommandContext
): Promise<CommandOutput[]> {
  try {
    const { getDefaultProvider } = await import("../ai/providers/index.js");
    const provider = getDefaultProvider();
    if (!provider) {
      return [
        {
          type: "error",
          content: `No LLM provider available for ${lang} snippet generation. Set an API key (ANTHROPIC_API_KEY, OPENAI_API_KEY, etc.)`,
        },
      ];
    }

    const { getLanguage } = await import("../codegen/languages.js");
    const langDef = getLanguage(lang);

    const opInfo = JSON.stringify({
      operationId: op.operationId,
      method: op.method.toUpperCase(),
      path: op.path,
      url,
      summary: op.summary,
      parameters: op.parameters,
      hasBody: !!op.requestBody,
      bodyContentType: op.requestBody?.contentType,
    }, null, 2);

    const code = await provider.complete([
      {
        role: "system",
        content: `You are an expert ${langDef.name} developer. Generate a concise, ready-to-use code snippet for calling a single API endpoint using ${langDef.httpLibrary}. Output ONLY the code, no markdown fences or explanations.`,
      },
      {
        role: "user",
        content: `Generate a ${langDef.name} snippet for this API call:\n${opInfo}`,
      },
    ], { maxTokens: 2048, temperature: 0 });

    // Strip code fences if present
    let result = code.trim();
    if (result.startsWith("```")) {
      const firstNewline = result.indexOf("\n");
      result = result.slice(firstNewline + 1);
      if (result.endsWith("```")) result = result.slice(0, -3).trim();
    }

    return [{ type: "text", content: result }];
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return [{ type: "error", content: `LLM snippet generation failed: ${msg}` }];
  }
}

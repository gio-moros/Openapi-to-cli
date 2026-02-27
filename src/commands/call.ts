import { registerCommand } from "./registry.js";
import type { CommandContext, CommandOutput } from "./registry.js";

registerCommand({
  name: "call",
  aliases: ["c", "exec", "run"],
  description: "Execute an API call",
  usage: "/call <operationId> [--param value ...]",
  execute: async (
    args: string[],
    ctx: CommandContext
  ): Promise<CommandOutput[]> => {
    if (args.length === 0) {
      return [
        {
          type: "error",
          content:
            "Usage: /call <operationId> [--param value ...]\nExample: /call listPets --limit 10",
        },
      ];
    }

    const operationId = args[0]!;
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
      return [
        { type: "error", content: `Operation "${operationId}" not found.` },
      ];
    }

    // Parse --key value pairs
    const params: Record<string, string> = {};
    for (let i = 1; i < args.length; i++) {
      const arg = args[i]!;
      if (arg.startsWith("--") && i + 1 < args.length) {
        params[arg.slice(2)] = args[++i]!;
      }
    }

    // Check required path params
    const missingRequired: string[] = [];
    for (const p of op.parameters.filter((p) => p.required && p.in === "path")) {
      if (!params[p.name]) {
        missingRequired.push(p.name);
      }
    }

    if (missingRequired.length > 0) {
      return [
        {
          type: "error",
          content: `Missing required parameters: ${missingRequired.join(", ")}\nUsage: /call ${operationId} ${missingRequired.map((n) => `--${n} <value>`).join(" ")}`,
        },
      ];
    }

    // Build URL
    const baseUrl =
      ctx.config.baseUrl ?? ctx.api.servers[0]?.url ?? "http://localhost";
    let url = `${baseUrl}${op.path}`;
    const usedParams = new Set<string>();

    // Substitute path params
    for (const p of op.parameters.filter((p) => p.in === "path")) {
      if (params[p.name]) {
        url = url.replace(`{${p.name}}`, encodeURIComponent(params[p.name]!));
        usedParams.add(p.name);
      }
    }

    // Add query params
    const queryParts: string[] = [];
    for (const p of op.parameters.filter((p) => p.in === "query")) {
      if (params[p.name]) {
        queryParts.push(
          `${encodeURIComponent(p.name)}=${encodeURIComponent(params[p.name]!)}`
        );
        usedParams.add(p.name);
      }
    }
    if (queryParts.length > 0) url += `?${queryParts.join("&")}`;

    // Build headers
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...ctx.config.customHeaders,
    };

    // Auth
    if (ctx.auth.type === "bearer" && ctx.auth.token) {
      headers["Authorization"] = `Bearer ${ctx.auth.token}`;
    } else if (
      ctx.auth.type === "apikey" &&
      ctx.auth.headerName &&
      ctx.auth.token
    ) {
      headers[ctx.auth.headerName] = ctx.auth.token;
    } else if (
      ctx.auth.type === "basic" &&
      ctx.auth.username &&
      ctx.auth.password
    ) {
      headers["Authorization"] = `Basic ${Buffer.from(`${ctx.auth.username}:${ctx.auth.password}`).toString("base64")}`;
    }

    // Header params
    for (const p of op.parameters.filter((p) => p.in === "header")) {
      if (params[p.name]) {
        headers[p.name] = params[p.name]!;
        usedParams.add(p.name);
      }
    }

    // Body
    let body: string | undefined;
    if (params["body"]) {
      body = params["body"];
      usedParams.add("body");
    } else if (op.requestBody) {
      const bodyParams: Record<string, string> = {};
      for (const [key, value] of Object.entries(params)) {
        if (!usedParams.has(key)) {
          bodyParams[key] = value;
        }
      }
      if (Object.keys(bodyParams).length > 0) {
        body = JSON.stringify(bodyParams);
      }
    }

    if (body) {
      headers["Content-Type"] =
        op.requestBody?.contentType ?? "application/json";
    }

    // Execute
    const outputs: CommandOutput[] = [];
    outputs.push({
      type: "info",
      content: `${op.method.toUpperCase()} ${url}`,
    });

    try {
      const start = performance.now();
      const response = await fetch(url, {
        method: op.method.toUpperCase(),
        headers,
        body,
      });
      const duration = Math.round(performance.now() - start);

      const statusColor = response.ok ? "success" : "error";
      outputs.push({
        type: statusColor as "success" | "error",
        content: `${response.status} ${response.statusText} (${duration}ms)`,
      });

      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.includes("json")) {
        const json = await response.json();
        outputs.push({
          type: "json",
          content: JSON.stringify(json, null, 2),
          data: json,
        });
      } else {
        const text = await response.text();
        outputs.push({ type: "text", content: text });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      outputs.push({ type: "error", content: `Request failed: ${msg}` });
    }

    return outputs;
  },
});

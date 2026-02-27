import { registerCommand } from "./registry.js";
import type { CommandContext, CommandOutput } from "./registry.js";

registerCommand({
  name: "set",
  aliases: ["config"],
  description: "Configure defaults (baseUrl, format, headers)",
  usage: "/set baseUrl <url>\n/set format <json|table|raw>\n/set header <name> <value>\n/set verbose <true|false>",
  execute: async (
    args: string[],
    ctx: CommandContext
  ): Promise<CommandOutput[]> => {
    if (args.length === 0) {
      const baseUrl =
        ctx.config.baseUrl ?? ctx.api.servers[0]?.url ?? "(not set)";
      const lines = [
        "Current configuration:",
        `  baseUrl:  ${baseUrl}`,
        `  format:   ${ctx.config.outputFormat}`,
        `  verbose:  ${ctx.config.verbose}`,
      ];
      const headerCount = Object.keys(ctx.config.customHeaders).length;
      if (headerCount > 0) {
        lines.push(`  headers:  ${headerCount} custom header(s)`);
        for (const [k, v] of Object.entries(ctx.config.customHeaders)) {
          lines.push(`    ${k}: ${v}`);
        }
      }
      if (ctx.api.servers.length > 0) {
        lines.push("\nAvailable servers:");
        for (const s of ctx.api.servers) {
          lines.push(
            `  - ${s.url}${s.description ? ` (${s.description})` : ""}`
          );
        }
      }
      return [{ type: "info", content: lines.join("\n") }];
    }

    const key = args[0]!;
    const value = args.slice(1).join(" ");

    switch (key) {
      case "baseUrl":
      case "url":
      case "server":
        if (!value)
          return [
            { type: "error", content: "Usage: /set baseUrl <url>" },
          ];
        ctx.setConfig({ baseUrl: value });
        return [{ type: "success", content: `Base URL set to: ${value}` }];

      case "format":
        if (!["json", "table", "raw"].includes(value))
          return [
            {
              type: "error",
              content: "Format must be: json, table, or raw",
            },
          ];
        ctx.setConfig({ outputFormat: value as "json" | "table" | "raw" });
        return [
          { type: "success", content: `Output format set to: ${value}` },
        ];

      case "verbose":
        ctx.setConfig({ verbose: value === "true" || value === "1" });
        return [
          {
            type: "success",
            content: `Verbose mode: ${value === "true" || value === "1" ? "on" : "off"}`,
          },
        ];

      case "header":
        if (args.length < 3)
          return [
            {
              type: "error",
              content: "Usage: /set header <name> <value>",
            },
          ];
        const headerName = args[1]!;
        const headerValue = args.slice(2).join(" ");
        ctx.setConfig({
          customHeaders: {
            ...ctx.config.customHeaders,
            [headerName]: headerValue,
          },
        });
        return [
          {
            type: "success",
            content: `Header set: ${headerName}: ${headerValue}`,
          },
        ];

      default:
        return [
          {
            type: "error",
            content: `Unknown setting: ${key}. Options: baseUrl, format, verbose, header`,
          },
        ];
    }
  },
});

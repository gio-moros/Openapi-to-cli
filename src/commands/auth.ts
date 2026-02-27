import { registerCommand } from "./registry.js";
import type { CommandContext, CommandOutput } from "./registry.js";

registerCommand({
  name: "auth",
  aliases: ["login"],
  description: "Configure authentication",
  usage:
    "/auth bearer --token <token>\n/auth apikey --header <name> --value <key>\n/auth basic --username <user> --password <pass>\n/auth none",
  execute: async (
    args: string[],
    ctx: CommandContext
  ): Promise<CommandOutput[]> => {
    if (args.length === 0) {
      // Show current auth state
      if (ctx.auth.type === "none") {
        const schemes = Object.entries(ctx.api.securitySchemes);
        if (schemes.length === 0) {
          return [{ type: "info", content: "No authentication configured. This API does not define security schemes." }];
        }
        const lines = ["No authentication configured.\n\nAvailable security schemes:"];
        for (const [name, scheme] of schemes) {
          lines.push(`  - ${name}: ${scheme.type}${scheme.type === "apiKey" ? ` (${(scheme as { in: string }).in}: ${(scheme as { name: string }).name})` : ""}`);
        }
        lines.push("\nUsage: /auth bearer --token <token>");
        return [{ type: "info", content: lines.join("\n") }];
      }

      return [
        {
          type: "success",
          content: `Authentication: ${ctx.auth.type}${ctx.auth.type === "apikey" ? ` (header: ${ctx.auth.headerName})` : ""}`,
        },
      ];
    }

    const type = args[0]!;
    const params: Record<string, string> = {};
    for (let i = 1; i < args.length; i++) {
      const arg = args[i]!;
      if (arg.startsWith("--") && i + 1 < args.length) {
        params[arg.slice(2)] = args[++i]!;
      }
    }

    switch (type) {
      case "bearer": {
        const token = params["token"] ?? params["value"];
        if (!token)
          return [
            { type: "error", content: "Usage: /auth bearer --token <token>" },
          ];
        ctx.setAuth({ type: "bearer", token });
        return [{ type: "success", content: "Bearer authentication configured." }];
      }

      case "apikey": {
        const headerName = params["header"] ?? params["name"];
        const value = params["value"] ?? params["key"];
        if (!headerName || !value)
          return [
            {
              type: "error",
              content:
                "Usage: /auth apikey --header <header-name> --value <api-key>",
            },
          ];
        ctx.setAuth({ type: "apikey", headerName, token: value });
        return [
          {
            type: "success",
            content: `API key authentication configured (header: ${headerName}).`,
          },
        ];
      }

      case "basic": {
        const username = params["username"] ?? params["user"];
        const password = params["password"] ?? params["pass"];
        if (!username || !password)
          return [
            {
              type: "error",
              content:
                "Usage: /auth basic --username <user> --password <pass>",
            },
          ];
        ctx.setAuth({ type: "basic", username, password });
        return [{ type: "success", content: "Basic authentication configured." }];
      }

      case "none":
        ctx.setAuth({ type: "none" });
        return [{ type: "info", content: "Authentication cleared." }];

      default:
        return [
          {
            type: "error",
            content: `Unknown auth type: ${type}. Options: bearer, apikey, basic, none`,
          },
        ];
    }
  },
});

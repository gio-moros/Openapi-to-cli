import { registerCommand, allCommands, findCommand } from "./registry.js";
import type { CommandOutput } from "./registry.js";

const BOLD = "\x1b[1m";
const CYAN = "\x1b[36m";
const WHITE = "\x1b[37m";
const DIM = "\x1b[2m";
const RED = "\x1b[31m";
const RESET = "\x1b[0m";

registerCommand({
  name: "help",
  aliases: ["h", "?"],
  description: "Show help for commands",
  usage: "/help [command]",
  execute: async (args: string[]): Promise<CommandOutput[]> => {
    if (args[0]) {
      const cmdName = args[0].replace(/^\//, "");
      const cmd = findCommand(cmdName);
      if (!cmd) {
        return [
          {
            type: "error",
            content: `Unknown command: ${cmdName}. Type /help to see all commands.`,
          },
        ];
      }

      const lines = [
        `\n${BOLD}/${cmd.name}${RESET}`,
        `${cmd.description}`,
        `\n${BOLD}Usage:${RESET}`,
        ...cmd.usage.split("\n").map((l) => `  ${WHITE}${l}${RESET}`),
      ];
      if (cmd.aliases.length > 0) {
        lines.push(
          `\n${BOLD}Aliases:${RESET} ${cmd.aliases.map((a) => `/${a}`).join(", ")}`
        );
      }
      lines.push("");
      return [{ type: "text", content: lines.join("\n") }];
    }

    const cmds = allCommands();
    const lines = [
      `\n${BOLD}${CYAN}specli${RESET} — Interactive OpenAPI CLI\n`,
      `${BOLD}Commands:${RESET}`,
    ];

    for (const cmd of cmds) {
      const name = `/${cmd.name}`.padEnd(14);
      lines.push(`  ${WHITE}${name}${RESET} ${cmd.description}`);
    }

    lines.push(
      `\n${BOLD}Tips:${RESET}`,
      `  Type any text to fuzzy-search endpoints`,
      `  Use ${WHITE}Tab${RESET} for auto-completion`,
      `  ${RED}*${RESET} marks required parameters`,
      `  Type ${WHITE}/help <command>${RESET} for detailed help`,
      ""
    );

    return [{ type: "text", content: lines.join("\n") }];
  },
});

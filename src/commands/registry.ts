import type { ParsedApi } from "../core/parser.js";
import type { OperationRegistry } from "../core/registry.js";
import type { AuthConfig } from "../ui/contexts/AuthContext.js";
import type { AppConfig } from "../ui/contexts/ConfigContext.js";

export interface CommandContext {
  api: ParsedApi;
  registry: OperationRegistry;
  auth: AuthConfig;
  config: AppConfig;
  setAuth: (auth: AuthConfig) => void;
  setConfig: (update: Partial<AppConfig>) => void;
}

export interface CommandOutput {
  type: "text" | "json" | "table" | "error" | "success" | "info";
  content: string;
  data?: unknown;
}

export interface Command {
  name: string;
  aliases: string[];
  description: string;
  usage: string;
  execute: (args: string[], ctx: CommandContext) => Promise<CommandOutput[]>;
}

const commands = new Map<string, Command>();

export function registerCommand(cmd: Command): void {
  commands.set(cmd.name, cmd);
  for (const alias of cmd.aliases) {
    commands.set(alias, cmd);
  }
}

export function findCommand(name: string): Command | undefined {
  return commands.get(name);
}

export function allCommands(): Command[] {
  const seen = new Set<string>();
  const result: Command[] = [];
  for (const cmd of commands.values()) {
    if (!seen.has(cmd.name)) {
      seen.add(cmd.name);
      result.push(cmd);
    }
  }
  return result;
}

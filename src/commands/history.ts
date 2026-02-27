import { registerCommand } from "./registry.js";
import type { CommandOutput } from "./registry.js";

interface HistoryRecord {
  timestamp: Date;
  command: string;
  operationId?: string;
  method?: string;
  url?: string;
  status?: number;
  duration?: number;
}

const requestHistory: HistoryRecord[] = [];

export function addToHistory(record: HistoryRecord): void {
  requestHistory.unshift(record);
  if (requestHistory.length > 100) requestHistory.pop();
}

registerCommand({
  name: "history",
  aliases: ["hist"],
  description: "Show command and request history",
  usage: "/history [--last <n>]",
  execute: async (args: string[]): Promise<CommandOutput[]> => {
    let limit = 10;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === "--last" && i + 1 < args.length) {
        limit = parseInt(args[++i]!, 10);
      }
    }

    if (requestHistory.length === 0) {
      return [{ type: "info", content: "No history yet. Use /call to execute API requests." }];
    }

    const entries = requestHistory.slice(0, limit);
    const lines = entries.map((h, i) => {
      const time = h.timestamp.toLocaleTimeString();
      const status = h.status ? ` → ${h.status}` : "";
      const dur = h.duration ? ` (${h.duration}ms)` : "";
      return `  ${i + 1}. [${time}] ${h.command}${status}${dur}`;
    });

    return [
      {
        type: "text",
        content: `\nRequest History (last ${entries.length}):\n${lines.join("\n")}\n`,
      },
    ];
  },
});

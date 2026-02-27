import { useMemo } from "react";
import { useSpec } from "../contexts/SpecContext.js";

const COMMANDS = [
  "/list",
  "/describe",
  "/call",
  "/auth",
  "/set",
  "/history",
  "/export",
  "/codegen",
  "/ask",
  "/help",
  "/quit",
];

export function useCompletion() {
  const { registry } = useSpec();

  const allCompletions = useMemo(() => {
    const opIds = registry.operationIds();
    return [...COMMANDS, ...opIds];
  }, [registry]);

  function complete(input: string): string[] {
    if (!input) return [];
    const lower = input.toLowerCase();

    // If input starts with /, only match commands
    if (input.startsWith("/")) {
      return COMMANDS.filter((c) => c.startsWith(lower));
    }

    // After a command, complete with operation IDs
    const parts = input.split(/\s+/);
    if (
      parts.length === 2 &&
      ["/describe", "/call", "/export"].includes(parts[0]!)
    ) {
      const prefix = parts[1]!.toLowerCase();
      const opIds = registry.operationIds();
      return opIds.filter((id) => id.toLowerCase().startsWith(prefix));
    }

    // General fuzzy match
    return allCompletions.filter((c) => c.toLowerCase().includes(lower));
  }

  return { complete, allCompletions };
}

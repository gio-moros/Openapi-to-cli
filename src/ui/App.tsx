import React, { useState, useCallback } from "react";
import { Box, Text, useApp, useInput } from "ink";
import TextInput from "ink-text-input";
import { SpecContext } from "./contexts/SpecContext.js";
import { AuthContext, type AuthConfig } from "./contexts/AuthContext.js";
import {
  ConfigContext,
  DEFAULT_CONFIG,
  type AppConfig,
} from "./contexts/ConfigContext.js";
import { StatusBar } from "./components/StatusBar.js";
import { ResponseDisplay } from "./components/ResponseDisplay.js";
import { Spinner } from "./components/Spinner.js";
import { findCommand, type CommandOutput, type CommandContext } from "../commands/index.js";
import type { ParsedApi } from "../core/parser.js";
import type { OperationRegistry } from "../core/registry.js";

// Import all commands to register them
import "../commands/index.js";

interface Props {
  api: ParsedApi;
  registry: OperationRegistry;
}

interface OutputBlock {
  id: number;
  input: string;
  outputs: CommandOutput[];
}

export function App({ api, registry }: Props) {
  const { exit } = useApp();
  const [input, setInput] = useState("");
  const [outputBlocks, setOutputBlocks] = useState<OutputBlock[]>([]);
  const [loading, setLoading] = useState(false);
  const [auth, setAuth] = useState<AuthConfig>({ type: "none" });
  const [config, setConfigState] = useState<AppConfig>(DEFAULT_CONFIG);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [nextId, setNextId] = useState(0);

  const setConfig = useCallback((update: Partial<AppConfig>) => {
    setConfigState((prev) => ({ ...prev, ...update }));
  }, []);

  const handleSubmit = useCallback(
    async (value: string) => {
      const trimmed = value.trim();
      if (!trimmed) return;

      // Add to history
      setCommandHistory((prev) => [trimmed, ...prev.slice(0, 99)]);
      setHistoryIndex(-1);
      setInput("");

      // Handle quit
      if (trimmed === "/quit" || trimmed === "/exit" || trimmed === "/q") {
        exit();
        return;
      }

      setLoading(true);

      const ctx: CommandContext = {
        api,
        registry,
        auth,
        config,
        setAuth,
        setConfig,
      };

      let outputs: CommandOutput[];

      try {
        // Parse command
        const parts = trimmed.split(/\s+/);
        const cmdName = parts[0]!;
        const args = parts.slice(1);

        if (cmdName.startsWith("/")) {
          const cmd = findCommand(cmdName.slice(1));
          if (cmd) {
            outputs = await cmd.execute(args, ctx);
          } else {
            outputs = [
              {
                type: "error",
                content: `Unknown command: ${cmdName}. Type /help for available commands.`,
              },
            ];
          }
        } else {
          // Treat as fuzzy search / natural language
          const results = registry.search(trimmed);
          if (results.length > 0) {
            const lines = [
              `Found ${results.length} matching endpoint(s):\n`,
            ];
            for (const op of results.slice(0, 10)) {
              const method = op.method.toUpperCase().padEnd(7);
              lines.push(
                `  ${method} ${op.path.padEnd(40)} ${op.summary || op.operationId}`
              );
            }
            lines.push(
              "\nTip: Use /call <operationId> to execute, or /describe <operationId> for details."
            );
            outputs = [{ type: "text", content: lines.join("\n") }];
          } else {
            // Try AI-powered search
            const askCmd = findCommand("ask");
            if (askCmd) {
              outputs = await askCmd.execute(
                trimmed.split(/\s+/),
                ctx
              );
            } else {
              outputs = [
                {
                  type: "info",
                  content: `No endpoints matching "${trimmed}". Type /help for commands.`,
                },
              ];
            }
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        outputs = [{ type: "error", content: `Error: ${msg}` }];
      }

      setOutputBlocks((prev) => [
        ...prev.slice(-20), // Keep last 20 blocks
        { id: nextId, input: trimmed, outputs },
      ]);
      setNextId((n) => n + 1);
      setLoading(false);
    },
    [api, registry, auth, config, setAuth, setConfig, exit, nextId]
  );

  // Handle history navigation
  useInput((_, key) => {
    if (key.upArrow) {
      const newIndex = Math.min(historyIndex + 1, commandHistory.length - 1);
      setHistoryIndex(newIndex);
      if (commandHistory[newIndex]) {
        setInput(commandHistory[newIndex]);
      }
    } else if (key.downArrow) {
      const newIndex = Math.max(historyIndex - 1, -1);
      setHistoryIndex(newIndex);
      setInput(newIndex === -1 ? "" : commandHistory[newIndex] ?? "");
    }
  });

  return (
    <SpecContext.Provider value={{ api, registry }}>
      <AuthContext.Provider value={{ auth, setAuth }}>
        <ConfigContext.Provider value={{ config, setConfig }}>
          <Box flexDirection="column" width="100%">
            <StatusBar />

            {/* Output history */}
            <Box flexDirection="column" paddingX={1}>
              {outputBlocks.map((block) => (
                <Box key={block.id} flexDirection="column" marginBottom={1}>
                  <Text dimColor>
                    {">"} {block.input}
                  </Text>
                  <ResponseDisplay outputs={block.outputs} />
                </Box>
              ))}
            </Box>

            {/* Loading */}
            {loading && (
              <Box paddingX={1}>
                <Spinner label="Processing..." />
              </Box>
            )}

            {/* Input prompt */}
            <Box paddingX={1}>
              <Text color="cyan" bold>
                specli{"> "}
              </Text>
              <TextInput
                value={input}
                onChange={setInput}
                onSubmit={handleSubmit}
                placeholder="Type a command or search..."
              />
            </Box>
          </Box>
        </ConfigContext.Provider>
      </AuthContext.Provider>
    </SpecContext.Provider>
  );
}

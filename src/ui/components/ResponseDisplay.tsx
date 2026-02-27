import React from "react";
import { Box, Text } from "ink";
import type { CommandOutput } from "../../commands/registry.js";

interface Props {
  outputs: CommandOutput[];
}

export function ResponseDisplay({ outputs }: Props) {
  return (
    <Box flexDirection="column">
      {outputs.map((output, i) => (
        <OutputLine key={i} output={output} />
      ))}
    </Box>
  );
}

function OutputLine({ output }: { output: CommandOutput }) {
  switch (output.type) {
    case "error":
      return (
        <Box paddingLeft={1}>
          <Text color="red">{output.content}</Text>
        </Box>
      );

    case "success":
      return (
        <Box paddingLeft={1}>
          <Text color="green">{output.content}</Text>
        </Box>
      );

    case "info":
      return (
        <Box paddingLeft={1}>
          <Text color="yellow">{output.content}</Text>
        </Box>
      );

    case "json":
      return (
        <Box paddingLeft={1} flexDirection="column">
          <JsonDisplay json={output.content} />
        </Box>
      );

    case "text":
    default:
      return (
        <Box paddingLeft={1}>
          <Text>{output.content}</Text>
        </Box>
      );
  }
}

function JsonDisplay({ json }: { json: string }) {
  // Simple colorized JSON output
  const colorized = json
    .replace(/"([^"]+)":/g, (_, key) => `\x1b[36m"${key}"\x1b[0m:`)
    .replace(/: "([^"]*)"/g, (_, val) => `: \x1b[32m"${val}"\x1b[0m`)
    .replace(/: (\d+\.?\d*)/g, (_, num) => `: \x1b[33m${num}\x1b[0m`)
    .replace(/: (true|false)/g, (_, bool) => `: \x1b[35m${bool}\x1b[0m`)
    .replace(/: (null)/g, `: \x1b[2mnull\x1b[0m`);

  return <Text>{colorized}</Text>;
}

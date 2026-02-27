import React from "react";
import { Box, Text } from "ink";
import { useSpec } from "../contexts/SpecContext.js";
import { useAuth } from "../contexts/AuthContext.js";

export function StatusBar() {
  const { api, registry } = useSpec();
  const { auth } = useAuth();

  const authStatus =
    auth.type === "none" ? "no auth" : `${auth.type} auth`;

  return (
    <Box
      borderStyle="single"
      borderColor="gray"
      paddingX={1}
      justifyContent="space-between"
    >
      <Text color="cyan" bold>
        {api.info.title}
      </Text>
      <Text dimColor>
        v{api.info.version} | {registry.operations.length} endpoints |{" "}
        {authStatus}
      </Text>
    </Box>
  );
}

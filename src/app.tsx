import React from "react";
import { render } from "ink";
import type { ParsedApi } from "./core/parser.js";
import type { OperationRegistry } from "./core/registry.js";
import { App } from "./ui/App.js";

export async function startRepl(
  api: ParsedApi,
  registry: OperationRegistry
): Promise<void> {
  const { waitUntilExit } = render(
    React.createElement(App, { api, registry })
  );
  await waitUntilExit();
}

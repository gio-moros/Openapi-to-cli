import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import chalk from "chalk";
import { parseSpec } from "./core/parser.js";
import { OperationRegistry } from "./core/registry.js";

export async function run(argv: string[]) {
  const args = await yargs(argv)
    .scriptName("specli")
    .usage("$0 <spec>", "Launch interactive REPL for an OpenAPI spec", (y) =>
      y.positional("spec", {
        describe: "Path or URL to OpenAPI spec (JSON or YAML)",
        type: "string",
        demandOption: true,
      })
    )
    .command(
      "list",
      "List all endpoints from a spec",
      (y) =>
        y.option("spec", {
          alias: "s",
          describe: "Path or URL to OpenAPI spec",
          type: "string",
          demandOption: true,
        }),
      async (args) => {
        await handleList(args.spec);
      }
    )
    .command(
      "call <operation>",
      "Call an API endpoint",
      (y) =>
        y
          .positional("operation", {
            describe: "Operation ID to call",
            type: "string",
            demandOption: true,
          })
          .option("spec", {
            alias: "s",
            describe: "Path or URL to OpenAPI spec",
            type: "string",
            demandOption: true,
          })
          .strict(false),
      async (args) => {
        await handleCall(args.spec, args.operation, args);
      }
    )
    .command(
      "codegen",
      "Generate client code from a spec",
      (y) =>
        y
          .option("spec", {
            alias: "s",
            describe: "Path or URL to OpenAPI spec",
            type: "string",
            demandOption: true,
          })
          .option("output", {
            alias: "o",
            describe: "Output directory",
            type: "string",
            default: "./api-client",
          })
          .option("format", {
            alias: "f",
            describe: "Output format",
            choices: ["typescript", "curl", "fetch"] as const,
            default: "typescript" as const,
          }),
      async (args) => {
        await handleCodegen(args.spec, args.output, args.format);
      }
    )
    .help()
    .version()
    .strict()
    .parse();

  // Default command: launch interactive REPL
  const spec = (args as { spec?: string }).spec;
  if (spec && !args._.length) {
    await launchRepl(spec);
  }
}

async function handleList(specPath: string) {
  const api = await parseSpec(specPath);
  const registry = OperationRegistry.fromApi(api);
  const grouped = registry.groupByTag();

  console.log(
    chalk.bold(
      `\n  ${chalk.cyan("specli")} — ${api.info.title} v${api.info.version}\n`
    )
  );

  for (const [tag, ops] of Object.entries(grouped)) {
    console.log(chalk.bold.underline(`  ${tag}`));
    for (const op of ops) {
      const method = op.method.toUpperCase().padEnd(7);
      const methodColor =
        {
          GET: chalk.green,
          POST: chalk.blue,
          PUT: chalk.yellow,
          PATCH: chalk.magenta,
          DELETE: chalk.red,
        }[op.method.toUpperCase()] ?? chalk.white;

      console.log(
        `    ${methodColor(method)} ${chalk.dim(op.path.padEnd(35))} ${op.summary || op.operationId}`
      );
    }
    console.log();
  }

  console.log(
    chalk.dim(
      `  ${registry.operations.length} endpoints across ${Object.keys(grouped).length} tags\n`
    )
  );
}

async function handleCall(
  specPath: string,
  operationId: string,
  rawArgs: Record<string, unknown>
) {
  const api = await parseSpec(specPath);
  const registry = OperationRegistry.fromApi(api);
  const op = registry.findById(operationId);

  if (!op) {
    const matches = registry.search(operationId);
    if (matches.length > 0) {
      console.log(
        chalk.yellow(`Operation "${operationId}" not found. Did you mean:`)
      );
      for (const m of matches.slice(0, 5)) {
        console.log(chalk.dim(`  - ${m.operationId}`));
      }
    } else {
      console.error(chalk.red(`Operation "${operationId}" not found.`));
    }
    process.exit(1);
  }

  // Extract params from remaining args (yargs puts them in rawArgs)
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawArgs)) {
    if (
      key !== "_" &&
      key !== "$0" &&
      key !== "spec" &&
      key !== "s" &&
      key !== "operation" &&
      typeof value === "string"
    ) {
      params[key] = value;
    }
  }

  const baseUrl = api.servers[0]?.url ?? "http://localhost";
  let url = `${baseUrl}${op.path}`;

  // Substitute path params
  for (const p of op.parameters.filter((p) => p.in === "path")) {
    const value = params[p.name];
    if (!value && p.required) {
      console.error(chalk.red(`Missing required path parameter: --${p.name}`));
      process.exit(1);
    }
    if (value) {
      url = url.replace(`{${p.name}}`, encodeURIComponent(value));
      delete params[p.name];
    }
  }

  // Add query params
  const queryParts: string[] = [];
  for (const p of op.parameters.filter((p) => p.in === "query")) {
    if (params[p.name]) {
      queryParts.push(
        `${encodeURIComponent(p.name)}=${encodeURIComponent(params[p.name]!)}`
      );
      delete params[p.name];
    }
  }
  if (queryParts.length > 0) url += `?${queryParts.join("&")}`;

  // Build body from remaining params
  let body: string | undefined;
  const remaining = Object.keys(params);
  if (op.requestBody && remaining.length > 0) {
    body = JSON.stringify(params);
  }

  const headers: Record<string, string> = { Accept: "application/json" };
  if (body) headers["Content-Type"] = op.requestBody?.contentType ?? "application/json";

  // Check env vars for auth
  const authToken = process.env["API_TOKEN"] ?? process.env["BEARER_TOKEN"];
  const apiKey = process.env["API_KEY"];
  if (authToken) headers["Authorization"] = `Bearer ${authToken}`;
  if (apiKey) headers["X-API-Key"] = apiKey;

  try {
    const start = performance.now();
    const response = await fetch(url, {
      method: op.method.toUpperCase(),
      headers,
      body,
    });
    const duration = Math.round(performance.now() - start);

    const statusColor = response.ok ? chalk.green : chalk.red;
    console.error(
      statusColor(`${response.status} ${response.statusText} (${duration}ms)`)
    );

    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("json")) {
      const json = await response.json();
      // Output pure JSON to stdout for piping
      console.log(JSON.stringify(json, null, 2));
    } else {
      const text = await response.text();
      console.log(text);
    }

    process.exit(response.ok ? 0 : 1);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(chalk.red(`Request failed: ${msg}`));
    process.exit(1);
  }
}

async function handleCodegen(
  specPath: string,
  output: string,
  format: string
) {
  try {
    const api = await parseSpec(specPath);
    const registry = OperationRegistry.fromApi(api);
    const { generateClient } = await import("./codegen/generator.js");

    console.log(
      chalk.dim(`Generating ${format} client from ${api.info.title}...`)
    );

    await generateClient(api, registry, output, format);

    console.log(
      chalk.green(`\nClient generated successfully at: ${output}/`)
    );
    console.log(chalk.dim(`  Types:     ${output}/types.ts`));
    console.log(chalk.dim(`  Client:    ${output}/client.ts`));
    console.log(chalk.dim(`  Index:     ${output}/index.ts`));
    console.log(chalk.dim(`  Package:   ${output}/package.json`));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(chalk.red(`Code generation failed: ${msg}`));
    process.exit(1);
  }
}

async function launchRepl(specPath: string) {
  try {
    const api = await parseSpec(specPath);
    const registry = OperationRegistry.fromApi(api);

    console.log(
      chalk.bold(
        `\n  ${chalk.cyan("specli")} — ${api.info.title} v${api.info.version}`
      )
    );
    console.log(
      chalk.dim(
        `  Loaded ${registry.operations.length} endpoints across ${Object.keys(registry.groupByTag()).length} tags`
      )
    );
    console.log(
      chalk.dim(`  Type ${chalk.white("/help")} for commands or start typing\n`)
    );

    // Phase 2 will replace this with the full React + Ink REPL
    const { startRepl } = await import("./app.js");
    await startRepl(api, registry);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(chalk.red(`\n  Error loading spec: ${message}\n`));
    process.exit(1);
  }
}

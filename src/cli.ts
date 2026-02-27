import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import chalk from "chalk";
import { parseSpec } from "./core/parser.js";
import { OperationRegistry } from "./core/registry.js";
import { listLanguages } from "./codegen/languages.js";
import { listFrameworks } from "./codegen/frameworks.js";
import { parseModelString, getDefaultProvider } from "./ai/providers/index.js";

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
          .option("lang", {
            alias: "l",
            describe: `Target language (${listLanguages().join(", ")})`,
            type: "string",
            default: "typescript",
          })
          .option("provider", {
            alias: "p",
            describe: "LLM provider/model (e.g. anthropic/claude-sonnet-4-20250514, openai/gpt-4o)",
            type: "string",
          }),
      async (args) => {
        await handleCodegen(args.spec, args.output, args.lang, args.provider);
      }
    )
    .command(
      "ui",
      "Generate frontend UI components from a spec",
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
            default: "./api-ui",
          })
          .option("framework", {
            alias: "f",
            describe: `Target framework (${listFrameworks().join(", ")})`,
            type: "string",
            default: "react",
          })
          .option("provider", {
            alias: "p",
            describe: "LLM provider/model (e.g. anthropic/claude-sonnet-4-20250514, openai/gpt-4o)",
            type: "string",
          })
          .option("operations", {
            describe: "Specific operation IDs (comma-separated)",
            type: "string",
          })
          .option("crud-only", {
            describe: "Only generate CRUD pages (skip standalone operations)",
            type: "boolean",
            default: false,
          }),
      async (args) => {
        await handleUiGen(
          args.spec,
          args.output,
          args.framework,
          args.provider,
          args.operations,
          args["crud-only"]
        );
      }
    )
    .command(
      "skills",
      "Manage specli skills",
      (y) =>
        y
          .command(
            "list",
            "List all discovered skills",
            {},
            async () => {
              const { loadSkills } = await import("./skills/index.js");
              const skills = await loadSkills();
              const all = skills.all();
              if (all.length === 0) {
                console.log(chalk.dim("No skills found."));
                console.log(chalk.dim("Run 'specli skills init' to create a skills directory."));
                return;
              }
              console.log(chalk.bold(`\n  Found ${all.length} skill(s):\n`));
              for (const s of all) {
                const langLabel = s.language ? chalk.cyan(` [${s.language}]`) : "";
                console.log(`  ${chalk.bold(s.name)} (${s.type})${langLabel}`);
                console.log(chalk.dim(`    ${s.description}`));
                console.log(chalk.dim(`    ${s.filePath}`));
              }
              console.log();
            }
          )
          .command(
            "init",
            "Create .specli/skills/ directory with an example skill",
            {},
            async () => {
              const { mkdir, writeFile } = await import("node:fs/promises");
              const { resolve } = await import("node:path");
              const dir = resolve(".specli/skills");
              await mkdir(dir, { recursive: true });
              const exampleSkill = `---
name: example-skill
type: codegen
description: Example skill — customize this for your project
language: python
priority: 10
---

## Instructions

Add any custom instructions for code generation here.
For example:
- Use specific libraries
- Follow certain coding conventions
- Add custom error handling patterns
`;
              await writeFile(resolve(dir, "example.md"), exampleSkill);
              console.log(chalk.green(`Created ${dir}/`));
              console.log(chalk.dim(`  Example skill: ${dir}/example.md`));
            }
          )
          .demandCommand(1, "Please specify a skills subcommand: list, init"),
      () => {}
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
  lang: string,
  providerStr?: string
) {
  try {
    const api = await parseSpec(specPath);
    const registry = OperationRegistry.fromApi(api);
    const { generateClient } = await import("./codegen/generator.js");
    const providerConfig = providerStr ? parseModelString(providerStr) : undefined;

    if (lang !== "typescript") {
      const providerName = providerConfig
        ? `${providerConfig.provider}/${providerConfig.model}`
        : getDefaultProvider()?.name ?? "no provider";
      console.log(chalk.dim(`Using ${providerName} for ${lang} generation...`));
    }

    console.log(
      chalk.dim(`Generating ${lang} client from ${api.info.title}...`)
    );

    await generateClient(api, registry, output, lang, providerConfig);

    console.log(
      chalk.green(`\nClient generated successfully at: ${output}/`)
    );

    // List generated files
    const { readdir } = await import("node:fs/promises");
    const files = await readdir(output);
    for (const file of files) {
      console.log(chalk.dim(`  ${output}/${file}`));
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(chalk.red(`Code generation failed: ${msg}`));
    process.exit(1);
  }
}

async function handleUiGen(
  specPath: string,
  output: string,
  framework: string,
  providerStr?: string,
  operationsStr?: string,
  crudOnly?: boolean
) {
  try {
    const api = await parseSpec(specPath);
    const registry = OperationRegistry.fromApi(api);
    const { generateUi } = await import("./codegen/ui-generator.js");
    const providerConfig = providerStr ? parseModelString(providerStr) : undefined;

    const providerName = providerConfig
      ? `${providerConfig.provider}/${providerConfig.model}`
      : getDefaultProvider()?.name ?? "no provider";
    console.log(chalk.dim(`Using ${providerName} for ${framework} UI generation...`));

    const operations = operationsStr
      ? operationsStr.split(",").map((s) => s.trim())
      : undefined;

    await generateUi(api, registry, output, {
      framework,
      provider: providerConfig,
      operations,
      crudOnly,
      onProgress: (msg) => console.log(chalk.dim(msg)),
    });

    console.log(
      chalk.green(`\n${framework} UI components generated successfully at: ${output}/`)
    );

    // List generated files recursively
    const { readdir } = await import("node:fs/promises");
    const listFiles = async (dir: string, prefix = "") => {
      const entries = await readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          await listFiles(`${dir}/${entry.name}`, `${prefix}${entry.name}/`);
        } else {
          console.log(chalk.dim(`  ${prefix}${entry.name}`));
        }
      }
    };
    await listFiles(output);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(chalk.red(`UI generation failed: ${msg}`));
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

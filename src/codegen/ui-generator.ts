import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ParsedApi } from "../core/parser.js";
import type { OperationRegistry, Operation } from "../core/registry.js";
import type { ProviderConfig, LlmProvider } from "../ai/types.js";
import { createProvider, getDefaultProvider } from "../ai/providers/index.js";
import { getFramework, type FrameworkDefinition } from "./frameworks.js";
import { detectCrudGroups, type CrudGroup } from "./crud-detector.js";
import { minifySpecForUi, type UiOperationContext } from "./ui-spec-minifier.js";
import {
  buildFormComponentPrompt,
  buildDisplayComponentPrompt,
  buildApiHookPrompt,
  buildCrudPagePrompt,
  buildUiTypesPrompt,
} from "./ui-prompts.js";

export interface UiGenerateOptions {
  framework: string;
  provider?: ProviderConfig;
  operations?: string[];
  crudOnly?: boolean;
  onProgress?: (msg: string) => void;
  extraInstructions?: string[];
}

export async function generateUi(
  api: ParsedApi,
  registry: OperationRegistry,
  outputDir: string,
  options: UiGenerateOptions
): Promise<void> {
  const fw = getFramework(options.framework);
  const provider = resolveProvider(options.provider);
  const progress = options.onProgress ?? (() => {});

  // Load skills for custom instructions
  const { loadSkills, runHookSkills } = await import("../skills/index.js");
  const skills = await loadSkills();
  const extraInstructions = [
    ...(options.extraInstructions ?? []),
    ...skills.codegenPrompts(options.framework),
  ];

  // Run pre-generation hooks
  const preHooks = skills.hooks("before-codegen", options.framework);
  if (preHooks.length > 0) {
    progress("Running pre-generation hooks...");
    await runHookSkills(preHooks, { outputDir, language: options.framework });
  }

  // Detect CRUD groups
  progress("Analyzing API for CRUD patterns...");
  const crudGroups = detectCrudGroups(registry);

  // Filter operations if specified
  let targetOps = registry.operations;
  if (options.operations?.length) {
    const ids = new Set(options.operations);
    targetOps = targetOps.filter((op) => ids.has(op.operationId));
  }

  // Minify spec with full schemas
  const minified = minifySpecForUi(api, crudGroups, targetOps);

  // Create output directories
  await mkdir(join(outputDir, "hooks"), { recursive: true });
  await mkdir(join(outputDir, "components"), { recursive: true });
  await mkdir(join(outputDir, "pages"), { recursive: true });

  // Step 1: Generate shared types
  progress(`Generating ${fw.name} types...`);
  const typesCode = await generateTypes(provider, fw, minified.schemas);
  await writeFile(join(outputDir, "types.ts"), typesCode);

  // Step 2: Process CRUD groups
  let generatedComponents = 0;
  const totalCrud = crudGroups.length;

  for (let i = 0; i < crudGroups.length; i++) {
    const group = crudGroups[i]!;
    const groupOps = getCrudOperations(group);
    const groupContexts = minified.operationContexts.filter((ctx) =>
      groupOps.some((op) => op.operationId === ctx.operation.operationId)
    );

    const resourceLower = group.resource.toLowerCase();
    await mkdir(join(outputDir, "components", resourceLower + "s"), { recursive: true });

    progress(`Generating ${fw.name} components — ${group.resource} (${i + 1}/${totalCrud})...`);

    // Generate API hook for this resource
    const hookCode = await generateApiHook(provider, fw, groupContexts, group.resource, minified.schemas);
    await writeFile(join(outputDir, "hooks", `use${group.resource}s.ts`), hookCode);
    generatedComponents++;

    // Generate form component (from create or update operation)
    const formOp = group.create ?? group.update;
    if (formOp) {
      const formCtx = groupContexts.find(
        (ctx) => ctx.operation.operationId === formOp.operationId
      );
      if (formCtx) {
        const formCode = await generateFormComponent(
          provider, fw, formCtx, minified.schemas, extraInstructions
        );
        await writeFile(
          join(outputDir, "components", resourceLower + "s", `${group.resource}Form${fw.fileExtension}`),
          formCode
        );
        generatedComponents++;
      }
    }

    // Generate list component (from list operation)
    if (group.list) {
      const listCtx = groupContexts.find(
        (ctx) => ctx.operation.operationId === group.list!.operationId
      );
      if (listCtx) {
        const listCode = await generateDisplayComponent(
          provider, fw, listCtx, "list", minified.schemas, extraInstructions
        );
        await writeFile(
          join(outputDir, "components", resourceLower + "s", `${group.resource}List${fw.fileExtension}`),
          listCode
        );
        generatedComponents++;
      }
    }

    // Generate detail component (from read operation)
    if (group.read) {
      const detailCtx = groupContexts.find(
        (ctx) => ctx.operation.operationId === group.read!.operationId
      );
      if (detailCtx) {
        const detailCode = await generateDisplayComponent(
          provider, fw, detailCtx, "detail", minified.schemas, extraInstructions
        );
        await writeFile(
          join(outputDir, "components", resourceLower + "s", `${group.resource}Detail${fw.fileExtension}`),
          detailCode
        );
        generatedComponents++;
      }
    }

    // Generate CRUD page
    if (!options.crudOnly || true) {
      const pageCode = await generateCrudPage(
        provider, fw, group, groupContexts, minified.schemas, extraInstructions
      );
      await writeFile(
        join(outputDir, "pages", `${group.resource}sPage${fw.fileExtension}`),
        pageCode
      );
      generatedComponents++;
    }
  }

  // Step 3: Handle non-CRUD operations (if not --crud-only)
  if (!options.crudOnly) {
    const crudOpIds = new Set(
      crudGroups.flatMap((g) => getCrudOperations(g).map((op) => op.operationId))
    );
    const standAloneContexts = minified.operationContexts.filter(
      (ctx) => !crudOpIds.has(ctx.operation.operationId)
    );

    for (const ctx of standAloneContexts) {
      const op = ctx.operation;
      const tag = op.tag.toLowerCase();
      await mkdir(join(outputDir, "components", tag), { recursive: true });

      progress(`Generating ${fw.name} component — ${op.operationId}...`);

      // Determine what to generate based on the operation
      if (ctx.requestSchema && (op.method === "post" || op.method === "put" || op.method === "patch")) {
        const formCode = await generateFormComponent(
          provider, fw, ctx, minified.schemas, extraInstructions
        );
        const name = toPascalCase(op.operationId);
        await writeFile(
          join(outputDir, "components", tag, `${name}Form${fw.fileExtension}`),
          formCode
        );
        generatedComponents++;
      }

      if (ctx.responseSchema && op.method === "get") {
        const displayType = ctx.responseSchema.includes('"type": "array"') ? "list" : "detail";
        const displayCode = await generateDisplayComponent(
          provider, fw, ctx, displayType, minified.schemas, extraInstructions
        );
        const name = toPascalCase(op.operationId);
        await writeFile(
          join(outputDir, "components", tag, `${name}Display${fw.fileExtension}`),
          displayCode
        );
        generatedComponents++;
      }
    }
  }

  // Step 4: Generate index file
  const indexCode = generateIndexFile(fw);
  await writeFile(join(outputDir, "index.ts"), indexCode);

  // Step 5: Generate package.json
  const pkgCode = generatePackageJson(fw, api.info);
  await writeFile(join(outputDir, "package.json"), pkgCode);

  // Run post-generation hooks
  const postHooks = skills.hooks("after-codegen", options.framework);
  if (postHooks.length > 0) {
    progress("Running post-generation hooks...");
    await runHookSkills(postHooks, { outputDir, language: options.framework });
  }

  progress(`Done! Generated ${generatedComponents} ${fw.name} components at ${outputDir}/`);
}

// --- LLM Generation Helpers ---

function resolveProvider(config?: ProviderConfig): LlmProvider {
  if (config) return createProvider(config);
  const provider = getDefaultProvider();
  if (!provider) {
    throw new Error(
      "No LLM provider available. Set one of these environment variables:\n" +
        "  ANTHROPIC_API_KEY  — for Anthropic Claude\n" +
        "  OPENAI_API_KEY     — for OpenAI GPT\n" +
        "  GEMINI_API_KEY     — for Google Gemini\n" +
        "  OPENROUTER_API_KEY — for OpenRouter\n" +
        "Or use --provider to specify one explicitly."
    );
  }
  return provider;
}

async function generateTypes(
  provider: LlmProvider,
  fw: FrameworkDefinition,
  schemas: string
): Promise<string> {
  const prompt = buildUiTypesPrompt(fw, schemas);
  const code = await provider.complete([
    { role: "system", content: prompt },
    { role: "user", content: `Generate TypeScript types for ${fw.name} UI components. Output ONLY code.` },
  ], { maxTokens: 8192, temperature: 0 });
  return stripCodeFences(code);
}

async function generateFormComponent(
  provider: LlmProvider,
  fw: FrameworkDefinition,
  ctx: UiOperationContext,
  schemas: string,
  extraInstructions?: string[]
): Promise<string> {
  const prompt = buildFormComponentPrompt(fw, ctx, schemas, extraInstructions);
  const code = await provider.complete([
    { role: "system", content: prompt },
    { role: "user", content: `Generate the ${fw.name} form component. Output ONLY code.` },
  ], { maxTokens: 8192, temperature: 0 });
  return stripCodeFences(code);
}

async function generateDisplayComponent(
  provider: LlmProvider,
  fw: FrameworkDefinition,
  ctx: UiOperationContext,
  displayType: "list" | "detail",
  schemas: string,
  extraInstructions?: string[]
): Promise<string> {
  const prompt = buildDisplayComponentPrompt(fw, ctx, displayType, schemas, extraInstructions);
  const code = await provider.complete([
    { role: "system", content: prompt },
    { role: "user", content: `Generate the ${fw.name} ${displayType} component. Output ONLY code.` },
  ], { maxTokens: 8192, temperature: 0 });
  return stripCodeFences(code);
}

async function generateApiHook(
  provider: LlmProvider,
  fw: FrameworkDefinition,
  contexts: UiOperationContext[],
  resourceName: string,
  schemas: string
): Promise<string> {
  const prompt = buildApiHookPrompt(fw, contexts, resourceName, schemas);
  const code = await provider.complete([
    { role: "system", content: prompt },
    { role: "user", content: `Generate the ${fw.name} API hooks for ${resourceName}. Output ONLY code.` },
  ], { maxTokens: 8192, temperature: 0 });
  return stripCodeFences(code);
}

async function generateCrudPage(
  provider: LlmProvider,
  fw: FrameworkDefinition,
  group: CrudGroup,
  contexts: UiOperationContext[],
  schemas: string,
  extraInstructions?: string[]
): Promise<string> {
  const prompt = buildCrudPagePrompt(fw, group, contexts, schemas, extraInstructions);
  const code = await provider.complete([
    { role: "system", content: prompt },
    { role: "user", content: `Generate the ${fw.name} CRUD page for ${group.resource}. Output ONLY code.` },
  ], { maxTokens: 16384, temperature: 0 });
  return stripCodeFences(code);
}

// --- Template Helpers ---

function getCrudOperations(group: CrudGroup): Operation[] {
  return [group.list, group.create, group.read, group.update, group.delete]
    .filter((op): op is Operation => !!op);
}

function generateIndexFile(fw: FrameworkDefinition): string {
  return `// Auto-generated barrel exports for ${fw.name} UI components
// Generated by specli

export * from "./types";

// Import components and pages as needed:
// export { PetForm } from "./components/pets/PetForm";
// export { PetList } from "./components/pets/PetList";
// export { PetsPage } from "./pages/PetsPage";
`;
}

function generatePackageJson(
  fw: FrameworkDefinition,
  apiInfo: { title: string; version: string }
): string {
  const name = apiInfo.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const deps: Record<string, string> = {};

  switch (fw.id) {
    case "react":
      deps["react"] = "^18.3.0";
      deps["react-dom"] = "^18.3.0";
      deps["react-hook-form"] = "^7.50.0";
      break;
    case "vue":
      deps["vue"] = "^3.4.0";
      deps["vee-validate"] = "^4.12.0";
      deps["@vee-validate/zod"] = "^4.12.0";
      break;
    case "svelte":
      deps["svelte"] = "^5.0.0";
      break;
  }

  return JSON.stringify(
    {
      name: `${name}-ui`,
      version: apiInfo.version,
      description: `Auto-generated ${fw.name} UI components for ${apiInfo.title}`,
      type: "module",
      dependencies: deps,
      devDependencies: {
        typescript: "^5.7.0",
      },
    },
    null,
    2
  );
}

function toPascalCase(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function stripCodeFences(code: string): string {
  let result = code.trim();
  const fenceMatch = result.match(/^```\w*\n([\s\S]*?)```$/);
  if (fenceMatch) {
    result = fenceMatch[1]!.trim();
  }
  if (result.startsWith("```")) {
    const firstNewline = result.indexOf("\n");
    if (firstNewline > 0) {
      result = result.slice(firstNewline + 1);
    }
    if (result.endsWith("```")) {
      result = result.slice(0, -3).trim();
    }
  }
  return result;
}

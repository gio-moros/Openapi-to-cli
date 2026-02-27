import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ParsedApi } from "../core/parser.js";
import type { OperationRegistry } from "../core/registry.js";
import type { ProviderConfig, LlmProvider } from "../ai/types.js";
import { createProvider, getDefaultProvider } from "../ai/providers/index.js";
import { getLanguage, type LanguageDefinition } from "./languages.js";
import { minifySpec, type MinifiedSpec } from "./spec-minifier.js";
import {
  buildTypesPrompt,
  buildClientPrompt,
  buildConfigPrompt,
} from "./prompts.js";

export interface GenerateOptions {
  language: string;
  provider?: ProviderConfig;
  streaming?: boolean;
  onProgress?: (msg: string) => void;
  extraInstructions?: string[];
}

export async function generateWithLlm(
  api: ParsedApi,
  registry: OperationRegistry,
  outputDir: string,
  options: GenerateOptions
): Promise<void> {
  const lang = getLanguage(options.language);
  const provider = resolveProvider(options.provider);
  const minified = minifySpec(api, registry);
  const progress = options.onProgress ?? (() => {});

  // Load skills for custom instructions
  const { loadSkills, runHookSkills } = await import("../skills/index.js");
  const skills = await loadSkills();
  const extraInstructions = [
    ...(options.extraInstructions ?? []),
    ...skills.codegenPrompts(options.language),
  ];

  // Run pre-codegen hooks
  const preHooks = skills.hooks("before-codegen", options.language);
  if (preHooks.length > 0) {
    progress("Running pre-codegen hooks...");
    await runHookSkills(preHooks, { outputDir, language: options.language });
  }

  await mkdir(outputDir, { recursive: true });

  // Step 1: Generate types/models
  progress(`Generating ${lang.name} types...`);
  const typesCode = await generateTypes(provider, lang, minified);
  await writeFile(join(outputDir, lang.modelsFile), typesCode);

  // Step 2: Generate client (chunked if large)
  progress(`Generating ${lang.name} client...`);
  const clientCode = await generateClient(
    provider,
    lang,
    minified,
    progress,
    extraInstructions.length > 0 ? extraInstructions : undefined
  );
  await writeFile(join(outputDir, lang.clientFile), clientCode);

  // Step 3: Generate package/config file
  progress(`Generating ${lang.name} project config...`);
  const configCode = await generateConfig(provider, lang, api.info);
  const configFile = lang.packageFiles[0]!;
  await writeFile(join(outputDir, configFile), configCode);

  // Step 4: Generate index/barrel file (simple template, no LLM)
  if (lang.indexFile !== lang.clientFile) {
    const indexCode = generateIndexFile(lang);
    await writeFile(join(outputDir, lang.indexFile), indexCode);
  }

  // Run post-codegen hooks
  const postHooks = skills.hooks("after-codegen", options.language);
  if (postHooks.length > 0) {
    progress("Running post-codegen hooks...");
    await runHookSkills(postHooks, { outputDir, language: options.language });
  }

  progress(`Done! Generated ${lang.name} client at ${outputDir}/`);
}

function resolveProvider(config?: ProviderConfig): LlmProvider {
  if (config) {
    return createProvider(config);
  }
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
  lang: LanguageDefinition,
  minified: MinifiedSpec
): Promise<string> {
  const prompt = buildTypesPrompt(lang, minified.schemas);
  const code = await provider.complete([
    { role: "system", content: prompt },
    {
      role: "user",
      content: `Generate the ${lang.name} type definitions for this API. Output ONLY code.`,
    },
  ], { maxTokens: 8192, temperature: 0 });

  return stripCodeFences(code);
}

async function generateClient(
  provider: LlmProvider,
  lang: LanguageDefinition,
  minified: MinifiedSpec,
  progress: (msg: string) => void,
  extraInstructions?: string[]
): Promise<string> {
  const totalOps = minified.tagChunks.reduce(
    (sum, c) => sum + JSON.parse(c.operations).length,
    0
  );

  // If small enough, generate all in one call
  const totalTokens = minified.tagChunks.reduce(
    (sum, c) => sum + c.tokenEstimate,
    0
  );

  if (totalTokens < 25000 || minified.tagChunks.length <= 2) {
    // Single call for all operations
    const combined: import("./spec-minifier.js").TagChunk = {
      tag: "all",
      operations: JSON.stringify(
        minified.tagChunks.flatMap((c) => JSON.parse(c.operations)),
        null,
        2
      ),
      tokenEstimate: totalTokens,
    };

    const prompt = buildClientPrompt(lang, minified, combined, extraInstructions);
    const code = await provider.complete([
      { role: "system", content: prompt },
      {
        role: "user",
        content: `Generate the ${lang.name} API client with methods for all ${totalOps} operations. Output ONLY code.`,
      },
    ], { maxTokens: 16384, temperature: 0 });

    return stripCodeFences(code);
  }

  // Chunk by tag for large specs
  const codeParts: string[] = [];
  let processed = 0;

  for (const chunk of minified.tagChunks) {
    const opsInChunk = JSON.parse(chunk.operations).length;
    processed += opsInChunk;
    progress(
      `Generating ${lang.name} client — ${chunk.tag} (${processed}/${totalOps})...`
    );

    const prompt = buildClientPrompt(lang, minified, chunk, extraInstructions);
    const code = await provider.complete([
      { role: "system", content: prompt },
      {
        role: "user",
        content: `Generate the ${lang.name} client methods for the "${chunk.tag}" group. This is part of a larger client — only generate the methods, not the class wrapper. Output ONLY code.`,
      },
    ], { maxTokens: 8192, temperature: 0 });

    codeParts.push(stripCodeFences(code));
  }

  // Combine into final client
  const combinePrompt = `You are an expert ${lang.name} developer. Combine these client method groups into a single, complete API client class/module.

## Target Language
- Language: ${lang.name}
- HTTP library: ${lang.httpLibrary}
- Naming convention: ${lang.namingConvention}

## Requirements
- Create ONE unified client class with all methods
- Include proper imports, constructor, and configuration
- Deduplicate any shared helper methods
- Maintain the same method signatures

## Code Parts
${codeParts.map((p, i) => `### Part ${i + 1}\n${p}`).join("\n\n")}

## Output
Output ONLY the final combined code. No markdown fences, no explanations.`;

  const combined = await provider.complete([
    { role: "system", content: combinePrompt },
    { role: "user", content: "Combine all parts into the final client. Output ONLY code." },
  ], { maxTokens: 16384, temperature: 0 });

  return stripCodeFences(combined);
}

async function generateConfig(
  provider: LlmProvider,
  lang: LanguageDefinition,
  apiInfo: { title: string; version: string }
): Promise<string> {
  const prompt = buildConfigPrompt(lang, apiInfo);
  const code = await provider.complete([
    { role: "system", content: prompt },
    {
      role: "user",
      content: `Generate the ${lang.packageFiles[0]} file. Output ONLY the file content.`,
    },
  ], { maxTokens: 2048, temperature: 0 });

  return stripCodeFences(code);
}

function generateIndexFile(lang: LanguageDefinition): string {
  switch (lang.id) {
    case "python":
      return `from .models import *\nfrom .client import *\n`;
    case "rust":
      return `pub mod models;\npub mod client;\n`;
    default:
      return `// Auto-generated index file\nexport * from "./${lang.clientFile.replace(lang.fileExtension, "")}";\nexport * from "./${lang.modelsFile.replace(lang.fileExtension, "")}";\n`;
  }
}

function stripCodeFences(code: string): string {
  // Remove markdown code fences if the LLM included them
  let result = code.trim();
  const fenceMatch = result.match(/^```\w*\n([\s\S]*?)```$/);
  if (fenceMatch) {
    result = fenceMatch[1]!.trim();
  }
  // Also handle case where it starts with ``` but might not end with it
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

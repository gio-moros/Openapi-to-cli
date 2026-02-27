import type { LanguageDefinition } from "./languages.js";
import type { MinifiedSpec, TagChunk } from "./spec-minifier.js";

export function buildTypesPrompt(
  lang: LanguageDefinition,
  schemas: string
): string {
  return `You are an expert ${lang.name} developer. Generate type/model definitions from the following OpenAPI schemas.

## Target Language
- Language: ${lang.name}
- Naming convention: ${lang.namingConvention}
- Type system: ${lang.typeSystem}

## Requirements
- Generate idiomatic ${lang.name} types/models/classes
- Use ${lang.namingConvention} naming convention
- Include all required and optional fields
- Add type annotations appropriate for ${lang.name}
${lang.id === "python" ? "- Use Pydantic BaseModel for models\n- Use Optional[] for optional fields\n- Add from __future__ import annotations at the top" : ""}
${lang.id === "go" ? "- Use struct types with json tags\n- Use pointer types for optional fields\n- Group related types together" : ""}
${lang.id === "rust" ? "- Use serde for serialization\n- Derive Debug, Clone, Serialize, Deserialize\n- Use Option<T> for optional fields" : ""}
${lang.id === "java" ? "- Use record classes where possible (Java 16+)\n- Use @JsonProperty annotations\n- Include getters/setters for older Java compatibility" : ""}
${lang.id === "csharp" ? "- Use C# record types or classes\n- Use [JsonPropertyName] attributes\n- Use nullable types (?) for optional fields" : ""}
${lang.id === "kotlin" ? "- Use data classes\n- Use @SerialName annotations\n- Use nullable types (?) for optional fields" : ""}
${lang.id === "swift" ? "- Use Codable structs\n- Use CodingKeys enum for JSON mapping\n- Use Optional for optional fields" : ""}
${lang.id === "ruby" ? "- Use plain Ruby classes or Struct\n- Add attr_accessor for fields\n- Include initialize method" : ""}
${lang.id === "php" ? "- Use PHP 8.1+ readonly classes\n- Include typed properties\n- Add constructor promotion" : ""}

## Output
Output ONLY the code. No markdown fences, no explanations, no comments about what was generated.

## Schemas
${schemas}`;
}

export function buildClientPrompt(
  lang: LanguageDefinition,
  spec: MinifiedSpec,
  chunk: TagChunk,
  extraInstructions?: string[]
): string {
  const instructions = extraInstructions?.length
    ? `\n## Custom Instructions\n${extraInstructions.join("\n\n")}\n`
    : "";

  return `You are an expert ${lang.name} developer. Generate an API client class/module for the "${chunk.tag}" group of operations.

## API Info
${spec.summary}

## Target Language
- Language: ${lang.name}
- HTTP library: ${lang.httpLibrary}
- Naming convention: ${lang.namingConvention}
- Async support: ${lang.supportsAsync ? "yes" : "no"}

## Requirements
- Create a client class/module with methods for each operation
- Use ${lang.httpLibrary} for HTTP requests
- Support configurable base URL and auth headers
- Use ${lang.namingConvention} for method names
- Include proper error handling
- Add method docstrings/comments with the HTTP method and path
${lang.supportsAsync ? "- Use async/await patterns" : ""}
${lang.id === "python" ? "- Use httpx.AsyncClient with async context manager\n- Type hints on all parameters and return values\n- Use the models from models.py for request/response types" : ""}
${lang.id === "go" ? "- Accept context.Context as first parameter\n- Return (result, error) tuples\n- Use http.Client with configurable transport" : ""}
${lang.id === "rust" ? "- Use reqwest::Client\n- Return Result<T, Error> types\n- Implement builder pattern for the client" : ""}
${instructions}
## Operations for "${chunk.tag}"
${chunk.operations}

## Available Types (from schemas)
These types are already defined in the models file — import and use them:
${spec.schemas.slice(0, 2000)}${spec.schemas.length > 2000 ? "\n..." : ""}

## Output
Output ONLY the code. No markdown fences, no explanations.`;
}

export function buildConfigPrompt(
  lang: LanguageDefinition,
  apiInfo: { title: string; version: string }
): string {
  const packageName = apiInfo.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return `Generate a ${lang.packageFiles[0]} file for a ${lang.name} API client library.

## Project Details
- Package name: ${packageName}-client
- Version: ${apiInfo.version}
- Description: Auto-generated ${lang.name} API client for ${apiInfo.title}
- HTTP library: ${lang.httpLibrary}

## Requirements
${lang.id === "python" ? `- Include httpx, pydantic as dependencies\n- Output a requirements.txt format` : ""}
${lang.id === "go" ? `- Module name: github.com/generated/${packageName}-client\n- Go 1.21+` : ""}
${lang.id === "rust" ? `- Include reqwest, serde, serde_json as dependencies\n- Edition 2021` : ""}
${lang.id === "java" ? `- Maven pom.xml with Jackson and java.net.http dependencies` : ""}
${lang.id === "csharp" ? `- .csproj file targeting net8.0\n- Include System.Text.Json` : ""}
${lang.id === "ruby" ? `- Gemfile with faraday gem` : ""}
${lang.id === "php" ? `- composer.json with guzzlehttp/guzzle` : ""}
${lang.id === "kotlin" ? `- build.gradle.kts with ktor-client and kotlinx-serialization` : ""}
${lang.id === "swift" ? `- Package.swift with swift-tools-version:5.9` : ""}

## Output
Output ONLY the file content. No markdown fences, no explanations.`;
}

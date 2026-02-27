export interface LanguageDefinition {
  id: string;
  name: string;
  fileExtension: string;
  namingConvention: string;
  httpLibrary: string;
  packageFiles: string[];
  supportsAsync: boolean;
  typeSystem: string;
  modelsFile: string;
  clientFile: string;
  indexFile: string;
}

export const LANGUAGES: Record<string, LanguageDefinition> = {
  typescript: {
    id: "typescript",
    name: "TypeScript",
    fileExtension: ".ts",
    namingConvention: "camelCase",
    httpLibrary: "fetch",
    packageFiles: ["package.json"],
    supportsAsync: true,
    typeSystem: "static",
    modelsFile: "types.ts",
    clientFile: "client.ts",
    indexFile: "index.ts",
  },
  python: {
    id: "python",
    name: "Python",
    fileExtension: ".py",
    namingConvention: "snake_case",
    httpLibrary: "httpx",
    packageFiles: ["requirements.txt", "pyproject.toml"],
    supportsAsync: true,
    typeSystem: "dynamic",
    modelsFile: "models.py",
    clientFile: "client.py",
    indexFile: "__init__.py",
  },
  go: {
    id: "go",
    name: "Go",
    fileExtension: ".go",
    namingConvention: "PascalCase",
    httpLibrary: "net/http",
    packageFiles: ["go.mod"],
    supportsAsync: false,
    typeSystem: "static",
    modelsFile: "models.go",
    clientFile: "client.go",
    indexFile: "client.go",
  },
  rust: {
    id: "rust",
    name: "Rust",
    fileExtension: ".rs",
    namingConvention: "snake_case",
    httpLibrary: "reqwest",
    packageFiles: ["Cargo.toml"],
    supportsAsync: true,
    typeSystem: "static+generics",
    modelsFile: "models.rs",
    clientFile: "client.rs",
    indexFile: "lib.rs",
  },
  java: {
    id: "java",
    name: "Java",
    fileExtension: ".java",
    namingConvention: "camelCase",
    httpLibrary: "java.net.http.HttpClient",
    packageFiles: ["pom.xml"],
    supportsAsync: true,
    typeSystem: "static",
    modelsFile: "Models.java",
    clientFile: "ApiClient.java",
    indexFile: "ApiClient.java",
  },
  csharp: {
    id: "csharp",
    name: "C#",
    fileExtension: ".cs",
    namingConvention: "PascalCase",
    httpLibrary: "HttpClient",
    packageFiles: ["*.csproj"],
    supportsAsync: true,
    typeSystem: "static",
    modelsFile: "Models.cs",
    clientFile: "ApiClient.cs",
    indexFile: "ApiClient.cs",
  },
  ruby: {
    id: "ruby",
    name: "Ruby",
    fileExtension: ".rb",
    namingConvention: "snake_case",
    httpLibrary: "faraday",
    packageFiles: ["Gemfile"],
    supportsAsync: false,
    typeSystem: "dynamic",
    modelsFile: "models.rb",
    clientFile: "client.rb",
    indexFile: "client.rb",
  },
  php: {
    id: "php",
    name: "PHP",
    fileExtension: ".php",
    namingConvention: "camelCase",
    httpLibrary: "Guzzle",
    packageFiles: ["composer.json"],
    supportsAsync: false,
    typeSystem: "dynamic",
    modelsFile: "Models.php",
    clientFile: "ApiClient.php",
    indexFile: "ApiClient.php",
  },
  kotlin: {
    id: "kotlin",
    name: "Kotlin",
    fileExtension: ".kt",
    namingConvention: "camelCase",
    httpLibrary: "ktor-client",
    packageFiles: ["build.gradle.kts"],
    supportsAsync: true,
    typeSystem: "static",
    modelsFile: "Models.kt",
    clientFile: "ApiClient.kt",
    indexFile: "ApiClient.kt",
  },
  swift: {
    id: "swift",
    name: "Swift",
    fileExtension: ".swift",
    namingConvention: "camelCase",
    httpLibrary: "URLSession",
    packageFiles: ["Package.swift"],
    supportsAsync: true,
    typeSystem: "static",
    modelsFile: "Models.swift",
    clientFile: "ApiClient.swift",
    indexFile: "ApiClient.swift",
  },
};

export function getLanguage(id: string): LanguageDefinition {
  const lang = LANGUAGES[id.toLowerCase()];
  if (!lang) {
    const available = Object.keys(LANGUAGES).join(", ");
    throw new Error(`Unknown language: ${id}. Available: ${available}`);
  }
  return lang;
}

export function listLanguages(): string[] {
  return Object.keys(LANGUAGES);
}

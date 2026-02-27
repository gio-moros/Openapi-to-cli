export interface FrameworkDefinition {
  id: string;
  name: string;
  fileExtension: string;
  styleExtension: string;
  language: string;
  componentPattern: string;
  stateManagement: string;
  httpApproach: string;
  namingConvention: string;
  formLibrary: string;
  uiLibrary: string;
  supportsTypeScript: boolean;
  packageFiles: string[];
}

export const FRAMEWORKS: Record<string, FrameworkDefinition> = {
  react: {
    id: "react",
    name: "React",
    fileExtension: ".tsx",
    styleExtension: ".module.css",
    language: "typescript",
    componentPattern: "functional",
    stateManagement: "hooks",
    httpApproach: "fetch+hooks",
    namingConvention: "PascalCase",
    formLibrary: "react-hook-form",
    uiLibrary: "tailwind",
    supportsTypeScript: true,
    packageFiles: ["package.json"],
  },
  vue: {
    id: "vue",
    name: "Vue 3",
    fileExtension: ".vue",
    styleExtension: ".css",
    language: "typescript",
    componentPattern: "sfc",
    stateManagement: "composition-api",
    httpApproach: "composables",
    namingConvention: "PascalCase",
    formLibrary: "vee-validate",
    uiLibrary: "tailwind",
    supportsTypeScript: true,
    packageFiles: ["package.json"],
  },
  svelte: {
    id: "svelte",
    name: "Svelte 5",
    fileExtension: ".svelte",
    styleExtension: ".css",
    language: "typescript",
    componentPattern: "runes",
    stateManagement: "runes",
    httpApproach: "stores",
    namingConvention: "PascalCase",
    formLibrary: "native",
    uiLibrary: "tailwind",
    supportsTypeScript: true,
    packageFiles: ["package.json"],
  },
};

export function getFramework(id: string): FrameworkDefinition {
  const fw = FRAMEWORKS[id.toLowerCase()];
  if (!fw) {
    const available = Object.keys(FRAMEWORKS).join(", ");
    throw new Error(`Unknown framework: ${id}. Available: ${available}`);
  }
  return fw;
}

export function listFrameworks(): string[] {
  return Object.keys(FRAMEWORKS);
}

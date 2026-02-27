export interface Skill {
  name: string;
  type: "codegen" | "command" | "hook";
  description: string;
  language?: string;
  trigger?: string;
  script?: string;
  priority: number;
  content: string;
  filePath: string;
}

export interface SkillRegistry {
  all(): Skill[];
  forType(type: Skill["type"]): Skill[];
  forLanguage(lang: string): Skill[];
  codegenPrompts(lang: string): string[];
  hooks(trigger: string, lang?: string): Skill[];
  commands(): Skill[];
}

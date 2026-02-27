import { readdir, readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { homedir } from "node:os";
import type { Skill, SkillRegistry } from "./types.js";

const SKILL_DIRS = [
  () => join(homedir(), ".config", "specli", "skills"),
  () => resolve(".specli", "skills"),
];

export async function loadSkills(): Promise<SkillRegistry> {
  const skills: Skill[] = [];

  for (const dirFn of SKILL_DIRS) {
    const dir = dirFn();
    try {
      const files = await readdir(dir);
      for (const file of files) {
        if (!file.endsWith(".md")) continue;
        const filePath = join(dir, file);
        const content = await readFile(filePath, "utf-8");
        try {
          const skill = parseSkillFile(filePath, content);
          skills.push(skill);
        } catch {
          // Skip invalid skill files
        }
      }
    } catch {
      // Directory doesn't exist, skip
    }
  }

  // Sort by priority (ascending), then deduplicate by name (last wins)
  skills.sort((a, b) => a.priority - b.priority);
  const byName = new Map<string, Skill>();
  for (const s of skills) {
    byName.set(s.name, s);
  }
  const deduped = Array.from(byName.values());

  return createRegistry(deduped);
}

export function parseSkillFile(filePath: string, raw: string): Skill {
  const frontmatterMatch = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!frontmatterMatch) {
    throw new Error(`Invalid skill file (no frontmatter): ${filePath}`);
  }

  const frontmatter = frontmatterMatch[1]!;
  const content = frontmatterMatch[2]!.trim();

  const meta = parseYamlFrontmatter(frontmatter);

  if (!meta.name || !meta.type) {
    throw new Error(`Skill file missing required fields (name, type): ${filePath}`);
  }

  const type = meta.type as Skill["type"];
  if (!["codegen", "command", "hook"].includes(type)) {
    throw new Error(`Invalid skill type "${type}" in ${filePath}`);
  }

  return {
    name: String(meta.name),
    type,
    description: String(meta.description ?? ""),
    language: meta.language ? String(meta.language) : undefined,
    trigger: meta.trigger ? String(meta.trigger) : undefined,
    script: meta.script ? String(meta.script) : undefined,
    priority: Number(meta.priority ?? 0),
    content,
    filePath,
  };
}

function parseYamlFrontmatter(yaml: string): Record<string, string | number> {
  const result: Record<string, string | number> = {};
  for (const line of yaml.split("\n")) {
    const match = line.match(/^(\w[\w-]*):\s*(.+)$/);
    if (match) {
      const key = match[1]!;
      let value: string | number = match[2]!.trim();
      // Remove quotes
      if ((value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      // Try to parse as number
      const num = Number(value);
      if (!isNaN(num) && value !== "") {
        result[key] = num;
      } else {
        result[key] = value;
      }
    }
  }
  return result;
}

function createRegistry(skills: Skill[]): SkillRegistry {
  return {
    all() {
      return skills;
    },

    forType(type) {
      return skills.filter((s) => s.type === type);
    },

    forLanguage(lang) {
      return skills.filter(
        (s) => !s.language || s.language === lang
      );
    },

    codegenPrompts(lang) {
      return skills
        .filter(
          (s) =>
            s.type === "codegen" &&
            (!s.language || s.language === lang)
        )
        .map((s) => s.content);
    },

    hooks(trigger, lang?) {
      return skills.filter(
        (s) =>
          s.type === "hook" &&
          s.trigger === trigger &&
          (!lang || !s.language || s.language === lang)
      );
    },

    commands() {
      return skills.filter((s) => s.type === "command");
    },
  };
}

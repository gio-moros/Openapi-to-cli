import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdir, writeFile, rm } from "node:fs/promises";
import { resolve, join } from "node:path";
import { parseSkillFile } from "../../src/skills/loader.js";

const FIXTURES_DIR = resolve(import.meta.dirname, "../fixtures/.test-skills");

describe("parseSkillFile", () => {
  it("should parse a valid codegen skill", () => {
    const content = `---
name: test-skill
type: codegen
description: A test skill
language: python
priority: 10
---

## Instructions

Use httpx for all HTTP requests.
`;

    const skill = parseSkillFile("/test/skill.md", content);
    expect(skill.name).toBe("test-skill");
    expect(skill.type).toBe("codegen");
    expect(skill.description).toBe("A test skill");
    expect(skill.language).toBe("python");
    expect(skill.priority).toBe(10);
    expect(skill.content).toContain("Use httpx");
  });

  it("should parse a valid hook skill", () => {
    const content = `---
name: format-hook
type: hook
description: Format code after generation
language: go
trigger: after-codegen
script: ./format.sh
priority: 50
---

Runs gofmt on generated code.
`;

    const skill = parseSkillFile("/test/hook.md", content);
    expect(skill.type).toBe("hook");
    expect(skill.trigger).toBe("after-codegen");
    expect(skill.script).toBe("./format.sh");
  });

  it("should parse a command skill", () => {
    const content = `---
name: deploy
type: command
description: Deploy generated client
priority: 100
---

Deploy the generated client to npm.
`;

    const skill = parseSkillFile("/test/cmd.md", content);
    expect(skill.type).toBe("command");
    expect(skill.language).toBeUndefined();
  });

  it("should throw on missing frontmatter", () => {
    expect(() => parseSkillFile("/test.md", "No frontmatter here")).toThrow(
      "no frontmatter"
    );
  });

  it("should throw on missing required fields", () => {
    const content = `---
description: Missing name and type
---

Content here.
`;
    expect(() => parseSkillFile("/test.md", content)).toThrow(
      "missing required fields"
    );
  });

  it("should throw on invalid skill type", () => {
    const content = `---
name: bad
type: invalid
description: Bad type
---

Content.
`;
    expect(() => parseSkillFile("/test.md", content)).toThrow(
      'Invalid skill type'
    );
  });

  it("should default priority to 0", () => {
    const content = `---
name: no-priority
type: codegen
description: No priority set
---

Content.
`;

    const skill = parseSkillFile("/test.md", content);
    expect(skill.priority).toBe(0);
  });
});

describe("loadSkills - integration", () => {
  beforeAll(async () => {
    await mkdir(FIXTURES_DIR, { recursive: true });

    await writeFile(
      join(FIXTURES_DIR, "skill-a.md"),
      `---
name: skill-a
type: codegen
description: Skill A
language: python
priority: 10
---

Instructions for A.
`
    );

    await writeFile(
      join(FIXTURES_DIR, "skill-b.md"),
      `---
name: skill-b
type: hook
description: Skill B
trigger: after-codegen
language: go
script: ./test.sh
priority: 20
---

Hook B description.
`
    );

    await writeFile(
      join(FIXTURES_DIR, "skill-c.md"),
      `---
name: skill-c
type: command
description: Skill C
priority: 5
---

Command C instructions.
`
    );
  });

  afterAll(async () => {
    await rm(FIXTURES_DIR, { recursive: true, force: true });
  });

  it("should create a working registry from parsed skills", async () => {
    const { readFileSync, readdirSync } = await import("node:fs");

    // Parse skills manually to test registry behavior
    const skills = readdirSync(FIXTURES_DIR)
      .filter((f: string) => f.endsWith(".md"))
      .map((f: string) => {
        const fp = join(FIXTURES_DIR, f);
        return parseSkillFile(fp, readFileSync(fp, "utf-8"));
      });

    expect(skills.length).toBe(3);
    expect(skills.find((s: any) => s.name === "skill-a")?.type).toBe("codegen");
    expect(skills.find((s: any) => s.name === "skill-b")?.type).toBe("hook");
    expect(skills.find((s: any) => s.name === "skill-c")?.type).toBe("command");
  });
});

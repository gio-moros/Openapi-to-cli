import { exec } from "node:child_process";
import { resolve, dirname } from "node:path";
import type { Skill } from "./types.js";

export interface HookContext {
  outputDir: string;
  language: string;
  specPath?: string;
}

export async function runHookSkills(
  skills: Skill[],
  context: HookContext
): Promise<void> {
  for (const skill of skills) {
    if (!skill.script) continue;

    const scriptPath = resolve(dirname(skill.filePath), skill.script);

    const env = {
      ...process.env,
      SPECLI_OUTPUT_DIR: context.outputDir,
      SPECLI_LANGUAGE: context.language,
      ...(context.specPath ? { SPECLI_SPEC_PATH: context.specPath } : {}),
    };

    try {
      await execAsync(scriptPath, { env, cwd: dirname(skill.filePath) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Hook "${skill.name}" failed: ${msg}`);
    }
  }
}

function execAsync(
  command: string,
  options: { env: Record<string, string | undefined>; cwd: string }
): Promise<string> {
  return new Promise((resolve, reject) => {
    exec(command, options, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`${error.message}\n${stderr}`));
        return;
      }
      if (stdout) console.log(stdout.toString().trim());
      resolve(stdout.toString());
    });
  });
}

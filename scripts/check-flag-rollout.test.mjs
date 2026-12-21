import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";

const root = process.cwd();
const tempDirs = [];

function runWithFixture({ registry, rollout }) {
  const dir = mkdtempSync(join(tmpdir(), "flag-rollout-test-"));
  tempDirs.push(dir);
  mkdirSync(join(dir, "src/lib/flags"), { recursive: true });
  mkdirSync(join(dir, "scripts"), { recursive: true });
  writeFileSync(join(dir, "src/lib/flags/registry.ts"), registry);
  writeFileSync(join(dir, "src/lib/flags/rollout.json"), JSON.stringify(rollout));
  const script = readFileSync(join(root, "scripts/check-flag-rollout.mjs"), "utf8");
  // Exercise the production script against isolated fixtures.
  const scriptPath = join(dir, "scripts/check-flag-rollout.mjs");
  writeFileSync(scriptPath, script);
  return spawnSync(process.execPath, [scriptPath], { cwd: dir, encoding: "utf8" });
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("check-flag-rollout", () => {
  it("fails and names a rollout flag with no registry entry", () => {
    const result = runWithFixture({
      registry: 'export const flags = [];',
      rollout: { absent_flag: { defaultValue: true, stage: "on", stages: ["off", "on"] } },
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("absent_flag");
  });

  it("accepts an internal-only flag excluded from rollout tracking", () => {
    const result = runWithFixture({
      registry: 'export const flags = [{ name: "internal_flag", defaultValue: false }];',
      rollout: {},
    });

    expect(result.status).toBe(0);
  });
});

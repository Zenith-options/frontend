import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("i18n checker help", () => {
  it("prints usage and exits successfully without running the catalog check", () => {
    const result = spawnSync(process.execPath, [new URL("./i18n-check.mjs", import.meta.url).pathname, "--help"], { encoding: "utf8" });
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/Usage:/i);
    expect(result.stdout).toContain("messages/en.json");
    expect(result.stderr).toBe("");
    expect(result.stdout).not.toContain("✓");
    expect(result.stdout).not.toContain("✗");
  });
});

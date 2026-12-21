import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

describe("vault backtest CLI non-2xx response (#540)", () => {
  let directory: string | undefined;

  afterEach(() => {
    if (directory) rmSync(directory, { recursive: true, force: true });
    directory = undefined;
  });

  it("fails with the response status and truncated body without writing output", () => {
    directory = mkdtempSync(join(tmpdir(), "vault-backtest-test-"));
    const outputPath = join(directory, "result.json");
    const datasetPath = join(directory, "dataset.json");
    // The test runner's fetch shim returns this backend error to the CLI.
    const shimPath = join(directory, "fetch-error.cjs");
    require("node:fs").writeFileSync(datasetPath, JSON.stringify({ revision: "fixture", underlying: "XLM", stepDays: 1, snapshots: [] }));
    require("node:fs").writeFileSync(shimPath, `global.fetch = async () => new Response('<html>upstream unavailable</html>', { status: 500 });`);

    const result = spawnSync(process.execPath, [
      "--require", shimPath,
      "node_modules/tsx/dist/cli.mjs", "scripts/vault-backtest.ts",
      "--dataset", datasetPath, "--out", outputPath,
    ], { encoding: "utf8" });

    expect(result.status).not.toBe(0);
    expect(`${result.stdout}\n${result.stderr}`).toMatch(/500/);
    expect(() => readFileSync(outputPath)).toThrow();
  });
});

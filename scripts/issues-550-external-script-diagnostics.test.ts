import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("external script checker diagnostics", () => {
  it("reports the source line and column for a violation", () => {
    const dir = mkdtempSync(join(tmpdir(), "external-script-check-"));
    try {
      mkdirSync(join(dir, "nested"));
      writeFileSync(join(dir, "nested", "page.html"), '<html>\n<body>\n<script src="https://cdn.example/app.js"></script>\n</body>\n</html>');
      const result = spawnSync(process.execPath, [new URL("./check-external-scripts.mjs", import.meta.url).pathname, "--html-dir", dir], { encoding: "utf8" });
      expect(result.status).toBe(1);
      expect(`${result.stdout}${result.stderr}`).toMatch(/page\.html:3:\d+/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

describe("security reporting documentation", () => {
  it("links contributors to the existing bug bounty program page", () => {
    const contributing = readFileSync(resolve(root, "CONTRIBUTING.md"), "utf8");
    const programPath = "docs/security/bug-bounty-program.md";

    expect(existsSync(resolve(root, programPath))).toBe(true);
    expect(contributing).toContain(programPath);
    expect(contributing).not.toContain("docs/bug-bounty.md");
  });
});

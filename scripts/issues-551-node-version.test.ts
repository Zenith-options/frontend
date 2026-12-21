import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Node version configuration", () => {
  it("uses the CI Node version in nvmrc and package engines", () => {
    const nvmVersion = readFileSync(new URL("../.nvmrc", import.meta.url), "utf8").trim();
    const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    const action = readFileSync(new URL("../.github/actions/setup/action.yml", import.meta.url), "utf8");
    const actionDefault = action.match(/node-version-file:[^\n]*\n[^]*?default:\s*['"]?([^\s'"#]+)/)?.[1];

    expect(nvmVersion).toMatch(/^\d+$/);
    expect(packageJson.engines?.node).toBe(`^${nvmVersion}.0.0`);
    expect(actionDefault).toBe(".nvmrc");
  });
});

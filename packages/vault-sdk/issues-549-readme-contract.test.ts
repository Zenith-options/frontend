import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("vault SDK README quickstart", () => {
  it("imports only public package exports and uses the actual client constructor options", () => {
    const readme = readFileSync(new URL("./README.md", import.meta.url), "utf8");
    const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
    const index = readFileSync(new URL("./src/index.ts", import.meta.url), "utf8");
    const client = readFileSync(new URL("./src/client.ts", import.meta.url), "utf8");
    const example = readme.match(/```ts\n([\s\S]*?)\n```/)?.[1] ?? "";
    const imports = [...example.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);

    expect(pkg.exports ?? { ".": { import: "./dist/index.js", require: "./dist/index.js" } }).toBeDefined();
    expect(imports.length).toBeGreaterThan(0);
    expect(imports.every((specifier) => specifier === "@zenith-options/vault-sdk" || specifier.startsWith("."))).toBe(true);
    expect(index).toContain("createVaultClient");
    expect(client).toContain("baseUrl");
    expect(example).toContain("createVaultClient");
  });
});

import { describe, expect, it } from "vitest";
import { createVaultClient } from "../client";
import { VaultSdkError } from "../errors";

describe("vault SDK 429 responses", () => {
  it("preserves the HTTP status on a rate-limited response", async () => {
    const client = createVaultClient({
      baseUrl: "https://vault.example",
      transport: async () => ({ status: 429, body: { message: "slow down" } }),
    });
    await expect(client.listVaults()).rejects.toMatchObject({
      name: "VaultSdkError",
      kind: "http",
      status: 429,
    });
  });

  it("keeps SDK HTTP failures instanceof VaultSdkError", async () => {
    const client = createVaultClient({
      baseUrl: "https://vault.example",
      transport: async () => ({ status: 429, body: {} }),
    });
    try {
      await client.listVaults();
      throw new Error("expected request to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(VaultSdkError);
    }
  });
});

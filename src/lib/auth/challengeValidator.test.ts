import { describe, expect, it, vi } from "vitest";
import { ChallengeValidationFailure, parseAndValidateChallenge } from "./challengeValidator";

const WALLET = "GDTEST000000000000000000000000000000000000000000000";

describe("parseAndValidateChallenge malformed input", () => {
  it.each(["not a real challenge", "Zenith wants you to sign in\n", "Zenith wants you to sign in\nwallet\nURI: https://app.zenith.trade"]) (
    "rejects malformed or truncated messages: %s",
    (message) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        expect(() => parseAndValidateChallenge(message, WALLET, { skipDomainCheck: true }))
          .toThrow(ChallengeValidationFailure);
        try {
          parseAndValidateChallenge(message, WALLET, { skipDomainCheck: true });
        } catch (error) {
          expect(error).toMatchObject({ code: "PARSE_ERROR" });
        }
      } finally {
        warn.mockRestore();
      }
    },
  );
});

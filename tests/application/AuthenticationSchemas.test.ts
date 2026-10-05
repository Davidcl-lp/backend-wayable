import { describe, expect, it } from "vitest";
import { registerBodySchema } from "../../src/presentation/http/schemas/authSchemas.js";

describe("registration age declaration", (): void => {
  const account = { email: "test@example.com", displayName: "Test", password: "a-long-test-password" };

  it("rejects a missing or false minimum-age declaration", (): void => {
    expect(registerBodySchema.safeParse(account).success).toBe(false);
    expect(registerBodySchema.safeParse({ ...account, confirmsMinimumAge: false }).success).toBe(false);
  });

  it("allows an account without storing accessibility needs", (): void => {
    const result = registerBodySchema.parse({ ...account, confirmsMinimumAge: true });
    expect(result.accessibilityProfiles).toEqual([]);
    expect(result.healthDataConsent).toBe(false);
  });
});

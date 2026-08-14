import { describe, expect, it } from "vitest";
import {
  loginBodySchema,
  registerBodySchema,
  updateAccessibilityProfileBodySchema,
} from "../../src/presentation/http/schemas/authSchemas.js";

describe("authentication schemas", (): void => {
  const account = { email: " Test@Example.com ", displayName: " Test ", password: "a-long-test-password" };

  it("normalizes the email and the display name", (): void => {
    const result = registerBodySchema.parse(account);

    expect(result.email).toBe("test@example.com");
    expect(result.displayName).toBe("Test");
  });

  it("rejects a short password and an invalid email", (): void => {
    expect(registerBodySchema.safeParse({ ...account, password: "1234567" }).success).toBe(false);
    expect(registerBodySchema.safeParse({ ...account, email: "not-an-email" }).success).toBe(false);
  });

  it("requires a password to log in", (): void => {
    expect(loginBodySchema.safeParse({ email: "test@example.com", password: "" }).success).toBe(false);
  });

  it("registers without an accessibility profile by default", (): void => {
    expect(registerBodySchema.parse(account).accessibilityProfile).toBeNull();
    expect(registerBodySchema.parse({ ...account, accessibilityProfile: "wheelchair" }).accessibilityProfile).toBe("wheelchair");
  });

  it("only accepts the known accessibility profiles", (): void => {
    expect(updateAccessibilityProfileBodySchema.safeParse({ accessibilityProfile: "reduced_mobility" }).success).toBe(true);
    expect(updateAccessibilityProfileBodySchema.safeParse({ accessibilityProfile: null }).success).toBe(true);
    expect(updateAccessibilityProfileBodySchema.safeParse({ accessibilityProfile: "flying" }).success).toBe(false);
    expect(updateAccessibilityProfileBodySchema.safeParse({}).success).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { loginBodySchema, registerBodySchema } from "../../src/presentation/http/schemas/authSchemas.js";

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
});

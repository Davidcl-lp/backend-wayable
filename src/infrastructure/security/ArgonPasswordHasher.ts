import argon2 from "argon2";
import { PasswordHasher } from "../../application/security/PasswordHasher.js";

export class ArgonPasswordHasher implements PasswordHasher {
  public async hash(plainTextPassword: string): Promise<string> {
    return argon2.hash(plainTextPassword, {
      type: argon2.argon2id,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  public async verify(
    passwordHash: string,
    plainTextPassword: string,
  ): Promise<boolean> {
    return argon2.verify(passwordHash, plainTextPassword);
  }
}

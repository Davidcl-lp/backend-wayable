import { createHash, randomBytes } from "node:crypto";
import {
  IssuedPasswordResetToken,
  PasswordResetTokenProvider,
} from "../../application/security/PasswordResetTokenProvider.js";

export class SecurePasswordResetTokenProvider implements PasswordResetTokenProvider {
  public issue(): IssuedPasswordResetToken {
    const token = randomBytes(32).toString("base64url");
    return { token, tokenHash: this.hash(token) };
  }

  public hash(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}

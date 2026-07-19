import { createHash, randomBytes } from "node:crypto";
import {
  IssuedRefreshToken,
  RefreshTokenProvider,
} from "../../application/security/RefreshTokenProvider.js";

export class SecureRefreshTokenProvider implements RefreshTokenProvider {
  public issue(): IssuedRefreshToken {
    const token = randomBytes(48).toString("base64url");
    return { token, tokenHash: this.hash(token) };
  }

  public hash(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}

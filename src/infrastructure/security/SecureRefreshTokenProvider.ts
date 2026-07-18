import { randomBytes } from "node:crypto";
import {
  IssuedRefreshToken,
  RefreshTokenProvider,
} from "../../application/security/RefreshTokenProvider.js";

export class SecureRefreshTokenProvider implements RefreshTokenProvider {
  public issue(): IssuedRefreshToken {
    const token = randomBytes(48).toString("base64url");
    return { token };
  }
}

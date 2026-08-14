import { PublicUserAccount } from "../../domain/models/UserAccount.js";

export interface AuthenticationContext {
  readonly userAgent?: string;
  readonly ipAddress?: string;
}

export interface AuthenticationResult {
  readonly user: PublicUserAccount;
  readonly accessToken: string;
  readonly accessTokenExpiresAt: Date;
  readonly refreshToken: string;
  readonly refreshTokenExpiresAt: Date;
}

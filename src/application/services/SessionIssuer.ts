import { AuthSessionRepository } from "../repositories/AuthSessionRepository.js";
import { AccessTokenProvider } from "../security/AccessTokenProvider.js";
import { RefreshTokenProvider } from "../security/RefreshTokenProvider.js";
import { UserAccount } from "../../domain/models/UserAccount.js";
import { AuthenticationResult } from "./AuthenticationResult.js";

export class SessionIssuer {
  public constructor(
    private readonly authSessionRepository: AuthSessionRepository,
    private readonly accessTokenProvider: AccessTokenProvider,
    private readonly refreshTokenProvider: RefreshTokenProvider,
    private readonly refreshTokenTimeToLiveDays: number,
  ) {}

  public async issue(user: UserAccount): Promise<AuthenticationResult> {
    const issuedRefreshToken = this.refreshTokenProvider.issue();
    const refreshTokenExpiresAt = this.createRefreshTokenExpiration();
    await this.authSessionRepository.create({
      refreshToken: issuedRefreshToken.token,
      userId: user.id,
      expiresAt: refreshTokenExpiresAt,
    });
    const accessToken = await this.accessTokenProvider.issue({
      userId: user.id,
    });

    return {
      user: user.toPublicAccount(),
      accessToken: accessToken.token,
      accessTokenExpiresAt: accessToken.expiresAt,
      refreshToken: issuedRefreshToken.token,
      refreshTokenExpiresAt,
    };
  }

  private createRefreshTokenExpiration(): Date {
    const millisecondsPerDay = 24 * 60 * 60 * 1_000;
    return new Date(
      Date.now() + this.refreshTokenTimeToLiveDays * millisecondsPerDay,
    );
  }
}

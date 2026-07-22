import { AuthSessionRepository } from "../repositories/AuthSessionRepository.js";
import { AccessTokenProvider } from "../security/AccessTokenProvider.js";
import { IdentifierGenerator } from "../security/IdentifierGenerator.js";
import { RefreshTokenProvider } from "../security/RefreshTokenProvider.js";
import { UserAccount } from "../../domain/models/UserAccount.js";
import {
  AuthenticationContext,
  AuthenticationResult,
} from "./AuthenticationResult.js";

export class SessionIssuer {
  public constructor(
    private readonly authSessionRepository: AuthSessionRepository,
    private readonly accessTokenProvider: AccessTokenProvider,
    private readonly refreshTokenProvider: RefreshTokenProvider,
    private readonly identifierGenerator: IdentifierGenerator,
    private readonly refreshTokenTimeToLiveDays: number,
  ) {}

  public async issue(
    user: UserAccount,
    context: AuthenticationContext,
  ): Promise<AuthenticationResult> {
    const issuedRefreshToken = this.refreshTokenProvider.issue();
    const refreshTokenExpiresAt = this.createRefreshTokenExpiration();
    const session = await this.authSessionRepository.create({
      sessionFamilyId: this.identifierGenerator.generate(),
      refreshTokenHash: issuedRefreshToken.tokenHash,
      userId: user.id,
      expiresAt: refreshTokenExpiresAt,
      ...(context.userAgent === undefined
        ? {}
        : { userAgent: context.userAgent }),
      ...(context.ipAddress === undefined
        ? {}
        : { ipAddress: context.ipAddress }),
    });
    const accessToken = await this.accessTokenProvider.issue({
      userId: user.id,
      sessionId: session.id,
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

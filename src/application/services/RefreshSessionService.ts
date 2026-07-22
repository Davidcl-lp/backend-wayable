import { AuthenticationError } from "../errors/AuthenticationError.js";
import { AuthSessionRepository } from "../repositories/AuthSessionRepository.js";
import { UserAccountRepository } from "../repositories/UserAccountRepository.js";
import { AccessTokenProvider } from "../security/AccessTokenProvider.js";
import { RefreshTokenProvider } from "../security/RefreshTokenProvider.js";
import {
  AuthenticationContext,
  AuthenticationResult,
} from "./AuthenticationResult.js";

export interface RefreshSessionRequest extends AuthenticationContext {
  readonly refreshToken: string;
}

export class RefreshSessionService {
  public constructor(
    private readonly authSessionRepository: AuthSessionRepository,
    private readonly userAccountRepository: UserAccountRepository,
    private readonly accessTokenProvider: AccessTokenProvider,
    private readonly refreshTokenProvider: RefreshTokenProvider,
    private readonly refreshTokenTimeToLiveDays: number,
  ) {}

  public async execute(
    request: RefreshSessionRequest,
  ): Promise<AuthenticationResult> {
    const now = new Date();
    const refreshTokenHash = this.refreshTokenProvider.hash(
      request.refreshToken,
    );
    const currentSession =
      await this.authSessionRepository.findByRefreshTokenHash(refreshTokenHash);

    if (currentSession === null) {
      throw new AuthenticationError("Invalid refresh token");
    }

    if (currentSession.isRevoked) {
      await this.authSessionRepository.revokeSessionFamily(
        currentSession.sessionFamilyId,
        now,
      );
      throw new AuthenticationError("Refresh token reuse detected");
    }

    if (currentSession.isExpired(now)) {
      await this.authSessionRepository.revokeSessionFamily(
        currentSession.sessionFamilyId,
        now,
      );
      throw new AuthenticationError("Refresh token expired");
    }

    const user = await this.userAccountRepository.findById(
      currentSession.userId,
    );

    if (user === null) {
      throw new AuthenticationError("Session user no longer exists");
    }

    const issuedRefreshToken = this.refreshTokenProvider.issue();
    const refreshTokenExpiresAt = this.createRefreshTokenExpiration(now);
    const replacementSession = await this.authSessionRepository.rotate({
      currentSessionId: currentSession.id,
      rotatedAt: now,
      replacement: {
        sessionFamilyId: currentSession.sessionFamilyId,
        refreshTokenHash: issuedRefreshToken.tokenHash,
        userId: currentSession.userId,
        expiresAt: refreshTokenExpiresAt,
        ...(request.userAgent === undefined
          ? {}
          : { userAgent: request.userAgent }),
        ...(request.ipAddress === undefined
          ? {}
          : { ipAddress: request.ipAddress }),
      },
    });

    if (replacementSession === null) {
      await this.authSessionRepository.revokeSessionFamily(
        currentSession.sessionFamilyId,
        now,
      );
      throw new AuthenticationError("Refresh token already used");
    }

    const accessToken = await this.accessTokenProvider.issue({
      userId: user.id,
      sessionId: replacementSession.id,
    });

    return {
      user: user.toPublicAccount(),
      accessToken: accessToken.token,
      accessTokenExpiresAt: accessToken.expiresAt,
      refreshToken: issuedRefreshToken.token,
      refreshTokenExpiresAt,
    };
  }

  private createRefreshTokenExpiration(now: Date): Date {
    const millisecondsPerDay = 24 * 60 * 60 * 1_000;
    return new Date(
      now.getTime() + this.refreshTokenTimeToLiveDays * millisecondsPerDay,
    );
  }
}

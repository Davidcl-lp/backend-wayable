import { describe, expect, it } from "vitest";
import { AuthenticationError } from "../../src/application/errors/AuthenticationError.js";
import { EmailAlreadyRegisteredError } from "../../src/application/errors/EmailAlreadyRegisteredError.js";
import {
  AuthSessionRepository,
  CreateAuthSessionData,
  RotateAuthSessionData,
} from "../../src/application/repositories/AuthSessionRepository.js";
import {
  CreateUserAccountData,
  UserAccountRepository,
} from "../../src/application/repositories/UserAccountRepository.js";
import {
  AccessTokenClaims,
  AccessTokenProvider,
  IssuedAccessToken,
} from "../../src/application/security/AccessTokenProvider.js";
import { IdentifierGenerator } from "../../src/application/security/IdentifierGenerator.js";
import { PasswordHasher } from "../../src/application/security/PasswordHasher.js";
import {
  IssuedRefreshToken,
  RefreshTokenProvider,
} from "../../src/application/security/RefreshTokenProvider.js";
import { LoginUserService } from "../../src/application/services/LoginUserService.js";
import { LogoutAllSessionsService } from "../../src/application/services/LogoutAllSessionsService.js";
import { RefreshSessionService } from "../../src/application/services/RefreshSessionService.js";
import { RegisterUserService } from "../../src/application/services/RegisterUserService.js";
import { SessionIssuer } from "../../src/application/services/SessionIssuer.js";
import { UpdateAccessibilityProfileService } from "../../src/application/services/UpdateAccessibilityProfileService.js";
import { AccessibilityProfileType } from "../../src/domain/models/AccessibilityProfileType.js";
import { AuthSession } from "../../src/domain/models/AuthSession.js";
import { UserAccount } from "../../src/domain/models/UserAccount.js";

describe("authentication services", (): void => {
  it("registers a normalized account and creates its first session", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const sessionRepository = new InMemoryAuthSessionRepository();
    const service = new RegisterUserService(
      userRepository,
      new PredictablePasswordHasher(),
      createSessionIssuer(sessionRepository),
    );

    const result = await service.execute({
      email: "  USER@Example.COM ",
      displayName: "  Alex  ",
      password: "a-secure-password",
      accessibilityProfile: "wheelchair",
    });

    expect(result.user.email).toBe("user@example.com");
    expect(result.user.displayName).toBe("Alex");
    expect(result.user.accessibilityProfile).toBe("wheelchair");
    expect(result.accessToken).toContain(result.user.id);
    expect(result.refreshToken).toBe("refresh-token-1");
    expect(userRepository.lastCreatedUser?.passwordHash).toBe(
      "hashed:a-secure-password",
    );
    expect(sessionRepository.sessions).toHaveLength(1);
  });

  it("rejects an email that is already registered", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const service = new RegisterUserService(
      userRepository,
      new PredictablePasswordHasher(),
      createSessionIssuer(new InMemoryAuthSessionRepository()),
    );
    await service.execute({ email: "user@example.com", displayName: "Alex", password: "a-secure-password", accessibilityProfile: null });

    await expect(
      service.execute({ email: "USER@example.com", displayName: "Alex", password: "a-secure-password", accessibilityProfile: null }),
    ).rejects.toBeInstanceOf(EmailAlreadyRegisteredError);
  });

  it("rejects a login without revealing which credential is wrong", async (): Promise<void> => {
    const service = new LoginUserService(
      new InMemoryUserAccountRepository(),
      new PredictablePasswordHasher(),
      createSessionIssuer(new InMemoryAuthSessionRepository()),
    );

    await expect(
      service.execute({
        email: "missing@example.com",
        password: "wrong-password",
      }),
    ).rejects.toEqual(new AuthenticationError("Invalid email or password"));
  });

  it("rotates a refresh token and invalidates the previous session", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const user = await userRepository.create({
      email: "user@example.com",
      displayName: "Alex",
      passwordHash: "hashed:password",
      accessibilityProfile: null,
    });
    expect(user).not.toBeNull();

    const sessionRepository = new InMemoryAuthSessionRepository();
    await sessionRepository.create({
      sessionFamilyId: "family-1",
      refreshTokenHash: "hash:old-token",
      userId: user!.id,
      expiresAt: new Date(Date.now() + 60_000),
    });
    const refreshTokenProvider = new PredictableRefreshTokenProvider();
    const service = new RefreshSessionService(
      sessionRepository,
      userRepository,
      new PredictableAccessTokenProvider(),
      refreshTokenProvider,
      30,
    );

    const result = await service.execute({ refreshToken: "old-token" });

    expect(result.refreshToken).toBe("refresh-token-1");
    expect(sessionRepository.sessions).toHaveLength(2);
    expect(sessionRepository.sessions[0]?.isRevoked).toBe(true);
    expect(sessionRepository.sessions[1]?.sessionFamilyId).toBe("family-1");
  });

  it("revokes a session family when a rotated token is reused", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const sessionRepository = new InMemoryAuthSessionRepository();
    const oldSession = await sessionRepository.create({
      sessionFamilyId: "compromised-family",
      refreshTokenHash: "hash:reused-token",
      userId: "user-1",
      expiresAt: new Date(Date.now() + 60_000),
    });
    sessionRepository.sessions[0] = new AuthSession({
      ...toSessionData(oldSession),
      revokedAt: new Date(),
    });
    const service = new RefreshSessionService(
      sessionRepository,
      userRepository,
      new PredictableAccessTokenProvider(),
      new PredictableRefreshTokenProvider(),
      30,
    );

    await expect(
      service.execute({ refreshToken: "reused-token" }),
    ).rejects.toThrow("Refresh token reuse detected");
    expect(sessionRepository.revokedFamilies).toContain("compromised-family");
  });

  it("rejects an expired refresh token and revokes its family", async (): Promise<void> => {
    const sessionRepository = new InMemoryAuthSessionRepository();
    await sessionRepository.create({
      sessionFamilyId: "expired-family",
      refreshTokenHash: "hash:expired-token",
      userId: "user-1",
      expiresAt: new Date(Date.now() - 1_000),
    });
    const service = new RefreshSessionService(
      sessionRepository,
      new InMemoryUserAccountRepository(),
      new PredictableAccessTokenProvider(),
      new PredictableRefreshTokenProvider(),
      30,
    );

    await expect(service.execute({ refreshToken: "expired-token" })).rejects.toEqual(
      new AuthenticationError("Refresh token expired"),
    );
    expect(sessionRepository.revokedFamilies).toContain("expired-family");
  });

  it("signs a person out of every device", async (): Promise<void> => {
    const sessionRepository = new InMemoryAuthSessionRepository();

    await new LogoutAllSessionsService(sessionRepository).execute("user-1");

    expect(sessionRepository.usersSignedOutEverywhere).toEqual(["user-1"]);
  });
});

function createSessionIssuer(
  sessionRepository: AuthSessionRepository,
): SessionIssuer {
  return new SessionIssuer(
    sessionRepository,
    new PredictableAccessTokenProvider(),
    new PredictableRefreshTokenProvider(),
    new PredictableIdentifierGenerator(),
    30,
  );
}

describe("accessibility profile", (): void => {
  it("changes and removes the profile of an account", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const user = await userRepository.create({
      email: "user@example.com",
      displayName: "Alex",
      passwordHash: "hashed:password",
      accessibilityProfile: null,
    });
    const service = new UpdateAccessibilityProfileService(userRepository);

    const updated = await service.execute({ userId: user!.id, accessibilityProfile: "visual_impairment" });
    expect(updated.accessibilityProfile).toBe("visual_impairment");

    const removed = await service.execute({ userId: user!.id, accessibilityProfile: null });
    expect(removed.accessibilityProfile).toBeNull();
  });

  it("rejects an account that no longer exists", async (): Promise<void> => {
    const service = new UpdateAccessibilityProfileService(new InMemoryUserAccountRepository());

    await expect(
      service.execute({ userId: "missing", accessibilityProfile: "wheelchair" }),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });
});

class InMemoryUserAccountRepository implements UserAccountRepository {
  private users: UserAccount[] = [];
  public lastCreatedUser: UserAccount | null = null;

  public async findById(userId: string): Promise<UserAccount | null> {
    return this.users.find((user: UserAccount): boolean => user.id === userId) ?? null;
  }

  public async findByEmail(email: string): Promise<UserAccount | null> {
    return this.users.find((user: UserAccount): boolean => user.email === email) ?? null;
  }

  public async create(
    data: CreateUserAccountData,
  ): Promise<UserAccount | null> {
    if (await this.findByEmail(data.email)) {
      return null;
    }

    const now = new Date();
    const user = new UserAccount({
      id: `user-${this.users.length + 1}`,
      ...data,
      createdAt: now,
      updatedAt: now,
    });
    this.users.push(user);
    this.lastCreatedUser = user;
    return user;
  }

  public async updateAccessibilityProfile(
    userId: string,
    accessibilityProfile: AccessibilityProfileType | null,
  ): Promise<UserAccount | null> {
    const user = await this.findById(userId);
    if (user === null) {
      return null;
    }

    const updatedUser = new UserAccount({ ...user, accessibilityProfile, updatedAt: new Date() });
    this.users = this.users.map((current: UserAccount): UserAccount =>
      current.id === userId ? updatedUser : current,
    );
    return updatedUser;
  }
}

class InMemoryAuthSessionRepository implements AuthSessionRepository {
  public readonly sessions: AuthSession[] = [];
  public readonly revokedFamilies: string[] = [];

  public async create(data: CreateAuthSessionData): Promise<AuthSession> {
    const now = new Date();
    const session = new AuthSession({
      id: `session-${this.sessions.length + 1}`,
      ...data,
      revokedAt: null,
      replacedBySessionId: null,
      createdAt: now,
      lastUsedAt: now,
    });
    this.sessions.push(session);
    return session;
  }

  public async findByRefreshTokenHash(
    refreshTokenHash: string,
  ): Promise<AuthSession | null> {
    return (
      this.sessions.find(
        (session: AuthSession): boolean =>
          session.refreshTokenHash === refreshTokenHash,
      ) ?? null
    );
  }

  public async rotate(data: RotateAuthSessionData): Promise<AuthSession | null> {
    const sessionIndex = this.sessions.findIndex(
      (session: AuthSession): boolean =>
        session.id === data.currentSessionId && !session.isRevoked,
    );

    if (sessionIndex < 0) {
      return null;
    }

    const currentSession = this.sessions[sessionIndex]!;
    const replacement = await this.create(data.replacement);
    this.sessions[sessionIndex] = new AuthSession({
      ...toSessionData(currentSession),
      revokedAt: data.rotatedAt,
      replacedBySessionId: replacement.id,
      lastUsedAt: data.rotatedAt,
    });
    return replacement;
  }

  public async revokeByRefreshTokenHash(
    _refreshTokenHash: string,
    _revokedAt: Date,
  ): Promise<void> {}

  public async revokeSessionFamily(
    sessionFamilyId: string,
    _revokedAt: Date,
  ): Promise<void> {
    this.revokedFamilies.push(sessionFamilyId);
  }

  public readonly usersSignedOutEverywhere: string[] = [];

  public async revokeAllForUser(
    userId: string,
    _revokedAt: Date,
  ): Promise<void> {
    this.usersSignedOutEverywhere.push(userId);
  }

  public async deleteExpiredBefore(instant: Date): Promise<number> {
    const kept = this.sessions.filter(
      (session: AuthSession): boolean => session.expiresAt >= instant,
    );
    const deletedCount = this.sessions.length - kept.length;
    this.sessions.splice(0, this.sessions.length, ...kept);
    return deletedCount;
  }
}


class PredictablePasswordHasher implements PasswordHasher {
  public async hash(plainTextPassword: string): Promise<string> {
    return `hashed:${plainTextPassword}`;
  }

  public async verify(passwordHash: string, plainTextPassword: string): Promise<boolean> {
    return passwordHash === `hashed:${plainTextPassword}`;
  }
}

class PredictableAccessTokenProvider implements AccessTokenProvider {
  public async issue(claims: AccessTokenClaims): Promise<IssuedAccessToken> {
    return {
      token: `access:${claims.userId}:${claims.sessionId}`,
      expiresAt: new Date(Date.now() + 60_000),
    };
  }

  public async verify(_token: string): Promise<AccessTokenClaims> {
    return { userId: "user-1", sessionId: "session-1" };
  }
}

class PredictableRefreshTokenProvider implements RefreshTokenProvider {
  private issuedTokenCount = 0;

  public issue(): IssuedRefreshToken {
    this.issuedTokenCount += 1;
    const token = `refresh-token-${this.issuedTokenCount}`;
    return { token, tokenHash: this.hash(token) };
  }

  public hash(token: string): string {
    return `hash:${token}`;
  }
}

class PredictableIdentifierGenerator implements IdentifierGenerator {
  public generate(): string {
    return "family-1";
  }
}

function toSessionData(session: AuthSession): {
  readonly id: string;
  readonly sessionFamilyId: string;
  readonly refreshTokenHash: string;
  readonly userId: string;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
  readonly replacedBySessionId: string | null;
  readonly createdAt: Date;
  readonly lastUsedAt: Date;
} {
  return {
    id: session.id,
    sessionFamilyId: session.sessionFamilyId,
    refreshTokenHash: session.refreshTokenHash,
    userId: session.userId,
    expiresAt: session.expiresAt,
    revokedAt: session.revokedAt,
    replacedBySessionId: session.replacedBySessionId,
    createdAt: session.createdAt,
    lastUsedAt: session.lastUsedAt,
  };
}

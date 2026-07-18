import { describe, expect, it } from "vitest";
import { AuthenticationError } from "../../src/application/errors/AuthenticationError.js";
import { EmailAlreadyRegisteredError } from "../../src/application/errors/EmailAlreadyRegisteredError.js";
import {
  AuthSessionRepository,
  CreateAuthSessionData,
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
import { PasswordHasher } from "../../src/application/security/PasswordHasher.js";
import {
  IssuedRefreshToken,
  RefreshTokenProvider,
} from "../../src/application/security/RefreshTokenProvider.js";
import { LoginUserService } from "../../src/application/services/LoginUserService.js";
import { LogoutSessionService } from "../../src/application/services/LogoutSessionService.js";
import { RefreshSessionService } from "../../src/application/services/RefreshSessionService.js";
import { RegisterUserService } from "../../src/application/services/RegisterUserService.js";
import { SessionIssuer } from "../../src/application/services/SessionIssuer.js";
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
    });

    expect(result.user.email).toBe("user@example.com");
    expect(result.user.displayName).toBe("Alex");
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
    await service.execute({ email: "user@example.com", displayName: "Alex", password: "a-secure-password" });

    await expect(
      service.execute({ email: "USER@example.com", displayName: "Alex", password: "a-secure-password" }),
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

  it("rotates a refresh token and removes the previous session", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const user = await userRepository.create({
      email: "user@example.com",
      displayName: "Alex",
      passwordHash: "hashed:password",
    });
    const sessionRepository = new InMemoryAuthSessionRepository();
    await sessionRepository.create({
      refreshToken: "old-token",
      userId: user!.id,
      expiresAt: new Date(Date.now() + 60_000),
    });
    const service = new RefreshSessionService(
      sessionRepository,
      userRepository,
      createSessionIssuer(sessionRepository),
    );

    const result = await service.execute({ refreshToken: "old-token" });

    expect(result.refreshToken).toBe("refresh-token-1");
    expect(sessionRepository.sessions.map((session: AuthSession): string => session.refreshToken)).toEqual([
      "refresh-token-1",
    ]);
    await expect(service.execute({ refreshToken: "old-token" })).rejects.toBeInstanceOf(
      AuthenticationError,
    );
  });

  it("rejects an expired refresh token", async (): Promise<void> => {
    const sessionRepository = new InMemoryAuthSessionRepository();
    await sessionRepository.create({
      refreshToken: "expired-token",
      userId: "user-1",
      expiresAt: new Date(Date.now() - 1_000),
    });
    const service = new RefreshSessionService(
      sessionRepository,
      new InMemoryUserAccountRepository(),
      createSessionIssuer(sessionRepository),
    );

    await expect(service.execute({ refreshToken: "expired-token" })).rejects.toEqual(
      new AuthenticationError("Refresh token expired"),
    );
  });

  it("removes the session on logout", async (): Promise<void> => {
    const sessionRepository = new InMemoryAuthSessionRepository();
    await sessionRepository.create({
      refreshToken: "token",
      userId: "user-1",
      expiresAt: new Date(Date.now() + 60_000),
    });

    await new LogoutSessionService(sessionRepository).execute("token");

    expect(sessionRepository.sessions).toHaveLength(0);
  });
});

function createSessionIssuer(
  sessionRepository: AuthSessionRepository,
): SessionIssuer {
  return new SessionIssuer(
    sessionRepository,
    new PredictableAccessTokenProvider(),
    new PredictableRefreshTokenProvider(),
    30,
  );
}

class InMemoryUserAccountRepository implements UserAccountRepository {
  private readonly users: UserAccount[] = [];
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
}

class InMemoryAuthSessionRepository implements AuthSessionRepository {
  public readonly sessions: AuthSession[] = [];
  private createdCount = 0;

  public async create(data: CreateAuthSessionData): Promise<AuthSession> {
    this.createdCount += 1;
    const session = new AuthSession({
      id: `session-${this.createdCount}`,
      ...data,
      createdAt: new Date(),
    });
    this.sessions.push(session);
    return session;
  }

  public async findByRefreshToken(refreshToken: string): Promise<AuthSession | null> {
    return this.sessions.find((session: AuthSession): boolean => session.refreshToken === refreshToken) ?? null;
  }

  public async delete(sessionId: string): Promise<void> {
    const index = this.sessions.findIndex((session: AuthSession): boolean => session.id === sessionId);
    if (index >= 0) this.sessions.splice(index, 1);
  }

  public async deleteByRefreshToken(refreshToken: string): Promise<void> {
    const session = await this.findByRefreshToken(refreshToken);
    if (session !== null) await this.delete(session.id);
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
    return { token: `access:${claims.userId}`, expiresAt: new Date(Date.now() + 60_000) };
  }

  public async verify(token: string): Promise<AccessTokenClaims> {
    return { userId: token.replace("access:", "") };
  }
}

class PredictableRefreshTokenProvider implements RefreshTokenProvider {
  private issuedCount = 0;

  public issue(): IssuedRefreshToken {
    this.issuedCount += 1;
    return { token: `refresh-token-${this.issuedCount}` };
  }
}

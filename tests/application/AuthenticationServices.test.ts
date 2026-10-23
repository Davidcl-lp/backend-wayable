import { describe, expect, it } from "vitest";
import { AuthenticationError } from "../../src/application/errors/AuthenticationError.js";
import {
  AuthSessionRepository,
  CreateAuthSessionData,
  RotateAuthSessionData,
} from "../../src/application/repositories/AuthSessionRepository.js";
import {
  CreateUserAccountData,
  DeletedAccountData,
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
import { RefreshSessionService } from "../../src/application/services/RefreshSessionService.js";
import {
  RegisterUserRequest,
  RegisterUserService,
} from "../../src/application/services/RegisterUserService.js";
import { HealthDataConsentRequiredError } from "../../src/application/errors/HealthDataConsentRequiredError.js";
import { currentPrivacyPolicyVersion } from "../../src/application/privacy/PrivacyPolicy.js";
import { DeleteAccountService } from "../../src/application/services/DeleteAccountService.js";
import { PurgeExpiredSessionsService } from "../../src/application/services/PurgeExpiredSessionsService.js";
import { UpdateAccessibilityNeedsService } from "../../src/application/services/UpdateAccessibilityNeedsService.js";
import {
  EvidenceFile,
  EvidenceStorage,
  StoredEvidence,
} from "../../src/application/storage/EvidenceStorage.js";
import { SessionIssuer } from "../../src/application/services/SessionIssuer.js";
import { AuthSession } from "../../src/domain/models/AuthSession.js";
import {
  StoredAccessibilityNeeds,
  UserAccessibilityProfileType,
  UserAccount,
} from "../../src/domain/models/UserAccount.js";

describe("authentication services", (): void => {
  it("registers a normalized account and creates its first session", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const sessionRepository = new InMemoryAuthSessionRepository();
    const passwordHasher = new PredictablePasswordHasher();
    const sessionIssuer = createSessionIssuer(sessionRepository);
    const service = new RegisterUserService(
      userRepository,
      passwordHasher,
      sessionIssuer,
    );

    const result = await service.execute({
      email: "  USER@Example.COM ",
      displayName: "  Alex  ",
      password: "a-secure-password",
      accessibilityProfiles: ["hearing_impairment", "wheelchair", "wheelchair"],
      healthDataConsent: true,
      userAgent: "test-browser",
    });

    expect(result.user.email).toBe("user@example.com");
    expect(result.user.accessibilityProfiles).toEqual(["wheelchair", "hearing_impairment"]);
    expect(result.user.displayName).toBe("Alex");
    expect(result.accessToken).toContain(result.user.id);
    expect(result.refreshToken).toBe("refresh-token-1");
    expect(userRepository.lastCreatedUser?.passwordHash).toBe(
      "hashed:a-secure-password",
    );
    expect(sessionRepository.sessions).toHaveLength(1);
  });

  it("rejects a login without revealing which credential is wrong", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const sessionRepository = new InMemoryAuthSessionRepository();
    const sessionIssuer = createSessionIssuer(sessionRepository);
    const service = new LoginUserService(
      userRepository,
      new PredictablePasswordHasher(),
      sessionIssuer,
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
      storedNeeds: null,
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
});

describe("privacy rules", (): void => {
  const consentInstant = new Date("2026-10-03T10:00:00Z");

  it("stores accessibility needs with a dated consent when the person agrees", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const service = createRegisterService(userRepository, consentInstant);

    const result = await service.execute(
      registrationRequest({ accessibilityProfiles: ["wheelchair"], healthDataConsent: true }),
    );

    expect(result.user.accessibilityProfiles).toEqual(["wheelchair"]);
    expect(result.user.healthDataConsentGrantedAt).toEqual(consentInstant);
    expect(userRepository.lastCreatedUser?.storedNeeds?.consent.policyVersion).toBe(
      currentPrivacyPolicyVersion,
    );
  });

  it("refuses to store accessibility needs without explicit consent", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const service = createRegisterService(userRepository, consentInstant);

    await expect(
      service.execute(
        registrationRequest({ accessibilityProfiles: ["visual_impairment"], healthDataConsent: false }),
      ),
    ).rejects.toBeInstanceOf(HealthDataConsentRequiredError);
    expect(userRepository.lastCreatedUser).toBeNull();
  });

  it("creates an account without needs, which requires no consent", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const service = createRegisterService(userRepository, consentInstant);

    const result = await service.execute(
      registrationRequest({ accessibilityProfiles: [], healthDataConsent: false }),
    );

    expect(result.user.accessibilityProfiles).toEqual([]);
    expect(result.user.healthDataConsentGrantedAt).toBeNull();
  });

  it("withdraws consent and removes the needs when the list is emptied", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const registered = await createRegisterService(userRepository, consentInstant).execute(
      registrationRequest({ accessibilityProfiles: ["wheelchair"], healthDataConsent: true }),
    );
    const service = new UpdateAccessibilityNeedsService(userRepository);

    const updated = await service.execute({
      userId: registered.user.id,
      accessibilityProfiles: [],
      healthDataConsent: false,
    });

    expect(updated.accessibilityProfiles).toEqual([]);
    expect(updated.healthDataConsentGrantedAt).toBeNull();
  });

  it("erases the account and the photos of its reports", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const registered = await createRegisterService(userRepository, consentInstant).execute(
      registrationRequest({ accessibilityProfiles: [], healthDataConsent: false }),
    );
    userRepository.evidenceImageUrlsByUser.set(registered.user.id, ["https://files/a.jpg"]);
    const evidenceStorage = new RecordingEvidenceStorage();
    const service = new DeleteAccountService(
      userRepository,
      new PredictablePasswordHasher(),
      evidenceStorage,
    );

    await service.execute({ userId: registered.user.id, password: "a-secure-password" });

    expect(await userRepository.findById(registered.user.id)).toBeNull();
    expect(evidenceStorage.deletedUrls).toEqual(["https://files/a.jpg"]);
  });

  it("keeps the account when the password is wrong", async (): Promise<void> => {
    const userRepository = new InMemoryUserAccountRepository();
    const registered = await createRegisterService(userRepository, consentInstant).execute(
      registrationRequest({ accessibilityProfiles: [], healthDataConsent: false }),
    );
    const service = new DeleteAccountService(
      userRepository,
      new PredictablePasswordHasher(),
      new RecordingEvidenceStorage(),
    );

    await expect(
      service.execute({ userId: registered.user.id, password: "wrong-password" }),
    ).rejects.toBeInstanceOf(AuthenticationError);
    expect(await userRepository.findById(registered.user.id)).not.toBeNull();
  });

  it("deletes only sessions whose refresh token has expired", async (): Promise<void> => {
    const now = new Date("2026-10-03T12:00:00Z");
    const sessionRepository = new InMemoryAuthSessionRepository();
    for (const expiresAt of [new Date("2026-10-01T00:00:00Z"), new Date("2026-10-30T00:00:00Z")]) {
      await sessionRepository.create({
        sessionFamilyId: "family",
        refreshTokenHash: `hash:${expiresAt.toISOString()}`,
        userId: "user-1",
        expiresAt,
        ipAddress: "203.0.113.7",
      });
    }

    const deletedCount = await new PurgeExpiredSessionsService(
      sessionRepository,
      (): Date => now,
    ).execute();

    expect(deletedCount).toBe(1);
    expect(sessionRepository.sessions.map((session: AuthSession): Date => session.expiresAt)).toEqual([
      new Date("2026-10-30T00:00:00Z"),
    ]);
  });
});

interface RegistrationChoice {
  readonly accessibilityProfiles: readonly UserAccessibilityProfileType[];
  readonly healthDataConsent: boolean;
}

function registrationRequest(choice: RegistrationChoice): RegisterUserRequest {
  return {
    email: "person@example.com",
    displayName: "Alex",
    password: "a-secure-password",
    ...choice,
  };
}

function createRegisterService(
  userRepository: UserAccountRepository,
  now: Date,
): RegisterUserService {
  return new RegisterUserService(
    userRepository,
    new PredictablePasswordHasher(),
    createSessionIssuer(new InMemoryAuthSessionRepository()),
    (): Date => now,
  );
}

class RecordingEvidenceStorage implements EvidenceStorage {
  public readonly deletedUrls: string[] = [];

  public async saveObstacleImage(file: EvidenceFile): Promise<StoredEvidence> {
    return { imageUrl: `https://files/${file.originalName}`, mimeType: file.mimeType };
  }

  public async deleteObstacleImage(imageUrl: string): Promise<void> {
    this.deletedUrls.push(imageUrl);
  }
}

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

class InMemoryUserAccountRepository implements UserAccountRepository {
  private readonly users: UserAccount[] = [];
  public lastCreatedUser: UserAccount | null = null;
  public readonly evidenceImageUrlsByUser = new Map<string, readonly string[]>();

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

  public async updateStoredNeeds(
    userId: string,
    storedNeeds: StoredAccessibilityNeeds | null,
  ): Promise<UserAccount | null> {
    const index = this.users.findIndex((user: UserAccount): boolean => user.id === userId);
    const current = this.users[index];
    if (current === undefined) return null;
    const updated = new UserAccount({ ...current, storedNeeds, updatedAt: new Date() });
    this.users[index] = updated;
    return updated;
  }

  public async updatePasswordHash(userId: string, passwordHash: string): Promise<boolean> {
    const index = this.users.findIndex((user: UserAccount): boolean => user.id === userId);
    const current = this.users[index];
    if (current === undefined) return false;
    this.users[index] = new UserAccount({ ...current, passwordHash, updatedAt: new Date() });
    return true;
  }

  public async delete(userId: string): Promise<DeletedAccountData | null> {
    const index = this.users.findIndex((user: UserAccount): boolean => user.id === userId);
    if (index < 0) return null;
    this.users.splice(index, 1);
    return { evidenceImageUrls: this.evidenceImageUrlsByUser.get(userId) ?? [] };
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

  public async verify(
    passwordHash: string,
    plainTextPassword: string,
  ): Promise<boolean> {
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

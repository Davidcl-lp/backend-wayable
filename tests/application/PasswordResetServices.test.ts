import { describe, expect, it } from "vitest";
import { EmailMessage, EmailSender } from "../../src/application/email/EmailSender.js";
import { PasswordResetEmailComposer } from "../../src/application/email/PasswordResetEmailComposer.js";
import { InvalidPasswordResetTokenError } from "../../src/application/errors/InvalidPasswordResetTokenError.js";
import {
  AuthSessionRepository,
  CreateAuthSessionData,
  RotateAuthSessionData,
} from "../../src/application/repositories/AuthSessionRepository.js";
import {
  CreatePasswordResetData,
  PasswordResetRepository,
} from "../../src/application/repositories/PasswordResetRepository.js";
import {
  CreateUserAccountData,
  DeletedAccountData,
  UserAccountRepository,
} from "../../src/application/repositories/UserAccountRepository.js";
import { PasswordHasher } from "../../src/application/security/PasswordHasher.js";
import {
  IssuedPasswordResetToken,
  PasswordResetTokenProvider,
} from "../../src/application/security/PasswordResetTokenProvider.js";
import { RequestPasswordResetService } from "../../src/application/services/RequestPasswordResetService.js";
import { ResetPasswordService } from "../../src/application/services/ResetPasswordService.js";
import { AuthSession } from "../../src/domain/models/AuthSession.js";
import {
  StoredAccessibilityNeeds,
  UserAccount,
} from "../../src/domain/models/UserAccount.js";

const requestedAt = new Date("2026-10-04T10:00:00Z");

describe("password reset", (): void => {
  it("emails a one-time link and stores only the token hash", async (): Promise<void> => {
    const context = createContext();

    await context.requestService(requestedAt).execute({ email: "  ANA@example.com " });

    expect(context.emailSender.messages).toHaveLength(1);
    const message = context.emailSender.messages[0]!;
    expect(message.to).toBe("ana@example.com");
    expect(message.text).toContain("https://gowayable.app/recuperar/nueva#token=token-1");
    expect(context.resetRepository.links[0]?.tokenHash).toBe("hash:token-1");
    expect(context.resetRepository.links[0]?.expiresAt).toEqual(
      new Date("2026-10-04T10:30:00Z"),
    );
  });

  it("does nothing visible for an email without an account", async (): Promise<void> => {
    const context = createContext();

    await context.requestService(requestedAt).execute({ email: "nobody@example.com" });

    expect(context.emailSender.messages).toHaveLength(0);
    expect(context.resetRepository.links).toHaveLength(0);
  });

  it("does not send a second email within a minute", async (): Promise<void> => {
    const context = createContext();

    await context.requestService(requestedAt).execute({ email: "ana@example.com" });
    await context
      .requestService(new Date(requestedAt.getTime() + 30_000))
      .execute({ email: "ana@example.com" });

    expect(context.emailSender.messages).toHaveLength(1);
  });

  it("changes the password once and signs out every device", async (): Promise<void> => {
    const context = createContext();
    await context.requestService(requestedAt).execute({ email: "ana@example.com" });
    const service = context.resetService(new Date(requestedAt.getTime() + 60_000));

    await service.execute({ token: "token-1", newPassword: "a-brand-new-password" });

    const user = await context.userRepository.findByEmail("ana@example.com");
    expect(user?.passwordHash).toBe("hashed:a-brand-new-password");
    expect(context.sessionRepository.usersSignedOutEverywhere).toEqual([user?.id]);
    await expect(
      service.execute({ token: "token-1", newPassword: "another-password-1" }),
    ).rejects.toBeInstanceOf(InvalidPasswordResetTokenError);
  });

  it("rejects an expired link", async (): Promise<void> => {
    const context = createContext();
    await context.requestService(requestedAt).execute({ email: "ana@example.com" });

    await expect(
      context
        .resetService(new Date("2026-10-04T10:31:00Z"))
        .execute({ token: "token-1", newPassword: "a-brand-new-password" }),
    ).rejects.toBeInstanceOf(InvalidPasswordResetTokenError);
  });
});

interface TestContext {
  readonly userRepository: SingleUserRepository;
  readonly resetRepository: InMemoryPasswordResetRepository;
  readonly sessionRepository: RecordingSessionRepository;
  readonly emailSender: RecordingEmailSender;
  requestService(now: Date): RequestPasswordResetService;
  resetService(now: Date): ResetPasswordService;
}

function createContext(): TestContext {
  const userRepository = new SingleUserRepository();
  const resetRepository = new InMemoryPasswordResetRepository();
  const sessionRepository = new RecordingSessionRepository();
  const emailSender = new RecordingEmailSender();
  const tokenProvider = new SequentialTokenProvider();

  return {
    userRepository,
    resetRepository,
    sessionRepository,
    emailSender,
    requestService: (now: Date): RequestPasswordResetService =>
      new RequestPasswordResetService(
        userRepository,
        resetRepository,
        tokenProvider,
        emailSender,
        new PasswordResetEmailComposer("https://gowayable.app"),
        { linkValidMinutes: 30, minimumSecondsBetweenEmails: 60 },
        (): Date => now,
      ),
    resetService: (now: Date): ResetPasswordService =>
      new ResetPasswordService(
        resetRepository,
        userRepository,
        sessionRepository,
        new PrefixPasswordHasher(),
        tokenProvider,
        (): Date => now,
      ),
  };
}

interface StoredLink extends CreatePasswordResetData {
  readonly createdAt: Date;
  usedAt: Date | null;
}

class InMemoryPasswordResetRepository implements PasswordResetRepository {
  public readonly links: StoredLink[] = [];

  public async replaceForUser(data: CreatePasswordResetData, now: Date): Promise<void> {
    this.links
      .filter((link: StoredLink): boolean => link.userId === data.userId && link.usedAt === null)
      .forEach((link: StoredLink): void => {
        link.usedAt = now;
      });
    this.links.push({ ...data, createdAt: now, usedAt: null });
  }

  public async findLatestRequestAt(userId: string): Promise<Date | null> {
    const own = this.links.filter((link: StoredLink): boolean => link.userId === userId);
    return own.at(-1)?.createdAt ?? null;
  }

  public async consume(tokenHash: string, now: Date): Promise<string | null> {
    const link = this.links.find(
      (candidate: StoredLink): boolean =>
        candidate.tokenHash === tokenHash && candidate.usedAt === null && candidate.expiresAt > now,
    );
    if (link === undefined) return null;
    link.usedAt = now;
    return link.userId;
  }

  public async deleteExpiredBefore(instant: Date): Promise<number> {
    const before = this.links.length;
    const kept = this.links.filter((link: StoredLink): boolean => link.expiresAt >= instant);
    this.links.splice(0, before, ...kept);
    return before - kept.length;
  }
}

class SingleUserRepository implements UserAccountRepository {
  private user = new UserAccount({
    id: "user-1",
    email: "ana@example.com",
    displayName: "Ana",
    passwordHash: "hashed:old-password",
    storedNeeds: null,
    createdAt: requestedAt,
    updatedAt: requestedAt,
  });

  public async findById(userId: string): Promise<UserAccount | null> {
    return userId === this.user.id ? this.user : null;
  }

  public async findByEmail(email: string): Promise<UserAccount | null> {
    return email === this.user.email ? this.user : null;
  }

  public async create(_data: CreateUserAccountData): Promise<UserAccount | null> {
    return null;
  }

  public async updateStoredNeeds(
    _userId: string,
    _storedNeeds: StoredAccessibilityNeeds | null,
  ): Promise<UserAccount | null> {
    return this.user;
  }

  public async updatePasswordHash(userId: string, passwordHash: string): Promise<boolean> {
    if (userId !== this.user.id) return false;
    this.user = new UserAccount({ ...this.user, passwordHash });
    return true;
  }

  public async delete(_userId: string): Promise<DeletedAccountData | null> {
    return null;
  }
}

class RecordingSessionRepository implements AuthSessionRepository {
  public readonly usersSignedOutEverywhere: string[] = [];

  public async create(_data: CreateAuthSessionData): Promise<AuthSession> {
    throw new Error("Not used in these tests.");
  }

  public async findByRefreshTokenHash(_refreshTokenHash: string): Promise<AuthSession | null> {
    return null;
  }

  public async rotate(_data: RotateAuthSessionData): Promise<AuthSession | null> {
    return null;
  }

  public async revokeByRefreshTokenHash(_refreshTokenHash: string, _revokedAt: Date): Promise<void> {}

  public async revokeSessionFamily(_sessionFamilyId: string, _revokedAt: Date): Promise<void> {}

  public async revokeAllForUser(userId: string, _revokedAt: Date): Promise<void> {
    this.usersSignedOutEverywhere.push(userId);
  }

  public async deleteExpiredBefore(_instant: Date): Promise<number> {
    return 0;
  }
}

class RecordingEmailSender implements EmailSender {
  public readonly messages: EmailMessage[] = [];

  public async send(message: EmailMessage): Promise<void> {
    this.messages.push(message);
  }
}

class SequentialTokenProvider implements PasswordResetTokenProvider {
  private issuedCount = 0;

  public issue(): IssuedPasswordResetToken {
    this.issuedCount += 1;
    const token = `token-${this.issuedCount}`;
    return { token, tokenHash: this.hash(token) };
  }

  public hash(token: string): string {
    return `hash:${token}`;
  }
}

class PrefixPasswordHasher implements PasswordHasher {
  public async hash(plainTextPassword: string): Promise<string> {
    return `hashed:${plainTextPassword}`;
  }

  public async verify(passwordHash: string, plainTextPassword: string): Promise<boolean> {
    return passwordHash === `hashed:${plainTextPassword}`;
  }
}

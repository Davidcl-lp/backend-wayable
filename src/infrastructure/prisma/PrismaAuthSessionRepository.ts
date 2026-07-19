import {
  AuthSession as PrismaAuthSession,
  PrismaClient,
} from "@prisma/client";
import {
  AuthSessionRepository,
  CreateAuthSessionData,
  RotateAuthSessionData,
} from "../../application/repositories/AuthSessionRepository.js";
import { AuthSession } from "../../domain/models/AuthSession.js";

export class PrismaAuthSessionRepository implements AuthSessionRepository {
  public constructor(private readonly prismaClient: PrismaClient) {}

  public async create(data: CreateAuthSessionData): Promise<AuthSession> {
    const session = await this.prismaClient.authSession.create({
      data: this.toCreateData(data),
    });
    return this.toDomain(session);
  }

  public async findByRefreshTokenHash(
    refreshTokenHash: string,
  ): Promise<AuthSession | null> {
    const session = await this.prismaClient.authSession.findUnique({
      where: { refreshTokenHash },
    });
    return session === null ? null : this.toDomain(session);
  }

  public async rotate(
    data: RotateAuthSessionData,
  ): Promise<AuthSession | null> {
    return this.prismaClient.$transaction(
      async (transaction): Promise<AuthSession | null> => {
        const revocationResult = await transaction.authSession.updateMany({
          where: {
            id: data.currentSessionId,
            revokedAt: null,
            expiresAt: { gt: data.rotatedAt },
          },
          data: {
            revokedAt: data.rotatedAt,
            lastUsedAt: data.rotatedAt,
          },
        });

        if (revocationResult.count !== 1) {
          return null;
        }

        const replacement = await transaction.authSession.create({
          data: this.toCreateData(data.replacement),
        });
        await transaction.authSession.update({
          where: { id: data.currentSessionId },
          data: { replacedBySessionId: replacement.id },
        });
        return this.toDomain(replacement);
      },
    );
  }

  public async revokeByRefreshTokenHash(
    refreshTokenHash: string,
    revokedAt: Date,
  ): Promise<void> {
    await this.prismaClient.authSession.updateMany({
      where: { refreshTokenHash, revokedAt: null },
      data: { revokedAt, lastUsedAt: revokedAt },
    });
  }

  public async revokeSessionFamily(
    sessionFamilyId: string,
    revokedAt: Date,
  ): Promise<void> {
    await this.prismaClient.authSession.updateMany({
      where: { sessionFamilyId, revokedAt: null },
      data: { revokedAt, lastUsedAt: revokedAt },
    });
  }

  public async revokeAllForUser(
    userId: string,
    revokedAt: Date,
  ): Promise<void> {
    await this.prismaClient.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt, lastUsedAt: revokedAt },
    });
  }

  public async deleteExpiredBefore(instant: Date): Promise<number> {
    const result = await this.prismaClient.authSession.deleteMany({
      where: { expiresAt: { lt: instant } },
    });
    return result.count;
  }

  private toCreateData(data: CreateAuthSessionData): {
    readonly sessionFamilyId: string;
    readonly refreshTokenHash: string;
    readonly userId: string;
    readonly expiresAt: Date;
    readonly userAgent?: string;
    readonly ipAddress?: string;
  } {
    return {
      sessionFamilyId: data.sessionFamilyId,
      refreshTokenHash: data.refreshTokenHash,
      userId: data.userId,
      expiresAt: data.expiresAt,
      ...(data.userAgent === undefined ? {} : { userAgent: data.userAgent }),
      ...(data.ipAddress === undefined ? {} : { ipAddress: data.ipAddress }),
    };
  }

  private toDomain(session: PrismaAuthSession): AuthSession {
    return new AuthSession({
      id: session.id,
      sessionFamilyId: session.sessionFamilyId,
      refreshTokenHash: session.refreshTokenHash,
      userId: session.userId,
      expiresAt: session.expiresAt,
      revokedAt: session.revokedAt,
      replacedBySessionId: session.replacedBySessionId,
      createdAt: session.createdAt,
      lastUsedAt: session.lastUsedAt,
    });
  }
}

import {
  AuthSession as PrismaAuthSession,
  PrismaClient,
} from "@prisma/client";
import {
  AuthSessionRepository,
  CreateAuthSessionData,
} from "../../application/repositories/AuthSessionRepository.js";
import { AuthSession } from "../../domain/models/AuthSession.js";

export class PrismaAuthSessionRepository implements AuthSessionRepository {
  public constructor(private readonly prismaClient: PrismaClient) {}

  public async create(data: CreateAuthSessionData): Promise<AuthSession> {
    const session = await this.prismaClient.authSession.create({
      data: {
        refreshToken: data.refreshToken,
        userId: data.userId,
        expiresAt: data.expiresAt,
      },
    });
    return this.toDomain(session);
  }

  public async findByRefreshToken(
    refreshToken: string,
  ): Promise<AuthSession | null> {
    const session = await this.prismaClient.authSession.findUnique({
      where: { refreshToken },
    });
    return session === null ? null : this.toDomain(session);
  }

  public async delete(sessionId: string): Promise<void> {
    await this.prismaClient.authSession.deleteMany({
      where: { id: sessionId },
    });
  }

  public async deleteByRefreshToken(refreshToken: string): Promise<void> {
    await this.prismaClient.authSession.deleteMany({
      where: { refreshToken },
    });
  }

  private toDomain(session: PrismaAuthSession): AuthSession {
    return new AuthSession({
      id: session.id,
      refreshToken: session.refreshToken,
      userId: session.userId,
      expiresAt: session.expiresAt,
      createdAt: session.createdAt,
    });
  }
}

import { AuthSession } from "../../domain/models/AuthSession.js";

export interface CreateAuthSessionData {
  readonly sessionFamilyId: string;
  readonly refreshTokenHash: string;
  readonly userId: string;
  readonly expiresAt: Date;
  readonly userAgent?: string;
  readonly ipAddress?: string;
}

export interface RotateAuthSessionData {
  readonly currentSessionId: string;
  readonly replacement: CreateAuthSessionData;
  readonly rotatedAt: Date;
}

export interface AuthSessionRepository {
  create(data: CreateAuthSessionData): Promise<AuthSession>;
  findByRefreshTokenHash(refreshTokenHash: string): Promise<AuthSession | null>;
  rotate(data: RotateAuthSessionData): Promise<AuthSession | null>;
  revokeByRefreshTokenHash(refreshTokenHash: string, revokedAt: Date): Promise<void>;
  revokeSessionFamily(sessionFamilyId: string, revokedAt: Date): Promise<void>;
  revokeAllForUser(userId: string, revokedAt: Date): Promise<void>;
  deleteExpiredBefore(instant: Date): Promise<number>;
}

import { AuthSession } from "../../domain/models/AuthSession.js";

export interface CreateAuthSessionData {
  readonly refreshToken: string;
  readonly userId: string;
  readonly expiresAt: Date;
}

export interface AuthSessionRepository {
  create(data: CreateAuthSessionData): Promise<AuthSession>;
  findByRefreshToken(refreshToken: string): Promise<AuthSession | null>;
  delete(sessionId: string): Promise<void>;
  deleteByRefreshToken(refreshToken: string): Promise<void>;
}

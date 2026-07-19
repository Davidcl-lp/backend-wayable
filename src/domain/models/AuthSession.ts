export interface AuthSessionData {
  readonly id: string;
  readonly sessionFamilyId: string;
  readonly refreshTokenHash: string;
  readonly userId: string;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
  readonly replacedBySessionId: string | null;
  readonly createdAt: Date;
  readonly lastUsedAt: Date;
}

export class AuthSession {
  public readonly id: string;
  public readonly sessionFamilyId: string;
  public readonly refreshTokenHash: string;
  public readonly userId: string;
  public readonly expiresAt: Date;
  public readonly revokedAt: Date | null;
  public readonly replacedBySessionId: string | null;
  public readonly createdAt: Date;
  public readonly lastUsedAt: Date;

  public constructor(data: AuthSessionData) {
    this.id = data.id;
    this.sessionFamilyId = data.sessionFamilyId;
    this.refreshTokenHash = data.refreshTokenHash;
    this.userId = data.userId;
    this.expiresAt = data.expiresAt;
    this.revokedAt = data.revokedAt;
    this.replacedBySessionId = data.replacedBySessionId;
    this.createdAt = data.createdAt;
    this.lastUsedAt = data.lastUsedAt;
  }

  public isExpired(now: Date): boolean {
    return this.expiresAt.getTime() <= now.getTime();
  }

  public get isRevoked(): boolean {
    return this.revokedAt !== null;
  }
}

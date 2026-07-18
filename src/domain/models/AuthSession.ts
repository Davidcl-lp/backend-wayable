export interface AuthSessionData {
  readonly id: string;
  readonly refreshToken: string;
  readonly userId: string;
  readonly expiresAt: Date;
  readonly createdAt: Date;
}

export class AuthSession {
  public readonly id: string;
  public readonly refreshToken: string;
  public readonly userId: string;
  public readonly expiresAt: Date;
  public readonly createdAt: Date;

  public constructor(data: AuthSessionData) {
    this.id = data.id;
    this.refreshToken = data.refreshToken;
    this.userId = data.userId;
    this.expiresAt = data.expiresAt;
    this.createdAt = data.createdAt;
  }

  public isExpired(now: Date): boolean {
    return this.expiresAt.getTime() <= now.getTime();
  }
}

export interface CreatePasswordResetData {
  readonly userId: string;
  readonly tokenHash: string;
  readonly expiresAt: Date;
}

export interface PasswordResetRepository {
  replaceForUser(data: CreatePasswordResetData, now: Date): Promise<void>;
  findLatestRequestAt(userId: string): Promise<Date | null>;
  consume(tokenHash: string, now: Date): Promise<string | null>;
  deleteExpiredBefore(instant: Date): Promise<number>;
}

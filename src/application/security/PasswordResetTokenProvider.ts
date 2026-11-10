export interface IssuedPasswordResetToken {
  readonly token: string;
  readonly tokenHash: string;
}

export interface PasswordResetTokenProvider {
  issue(): IssuedPasswordResetToken;
  hash(token: string): string;
}

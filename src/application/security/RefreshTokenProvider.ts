export interface IssuedRefreshToken {
  readonly token: string;
  readonly tokenHash: string;
}

export interface RefreshTokenProvider {
  issue(): IssuedRefreshToken;
  hash(token: string): string;
}

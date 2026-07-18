export interface IssuedRefreshToken {
  readonly token: string;
}

export interface RefreshTokenProvider {
  issue(): IssuedRefreshToken;
}

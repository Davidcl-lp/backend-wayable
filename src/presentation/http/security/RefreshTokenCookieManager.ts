import { Request, Response } from "express";

type UnknownRecord = Record<string, unknown>;

export class RefreshTokenCookieManager {
  private static readonly cookieName = "wayable_refresh_token";
  private static readonly cookiePath = "/api/auth";

  public constructor(private readonly secure: boolean) {}

  public read(request: Request): string | undefined {
    const cookies: unknown = request.cookies;

    if (!this.isRecord(cookies)) {
      return undefined;
    }

    const token = cookies[RefreshTokenCookieManager.cookieName];
    return typeof token === "string" && token.length > 0 ? token : undefined;
  }

  public write(
    response: Response,
    token: string,
    expiresAt: Date,
  ): void {
    response.cookie(RefreshTokenCookieManager.cookieName, token, {
      httpOnly: true,
      secure: this.secure,
      sameSite: "lax",
      path: RefreshTokenCookieManager.cookiePath,
      expires: expiresAt,
    });
  }

  public clear(response: Response): void {
    response.clearCookie(RefreshTokenCookieManager.cookieName, {
      httpOnly: true,
      secure: this.secure,
      sameSite: "lax",
      path: RefreshTokenCookieManager.cookiePath,
    });
  }

  private isRecord(value: unknown): value is UnknownRecord {
    return typeof value === "object" && value !== null;
  }
}

import { NextFunction, Request, Response } from "express";
import { AuthenticationError } from "../../../application/errors/AuthenticationError.js";
import { AccessTokenProvider } from "../../../application/security/AccessTokenProvider.js";

export class AuthenticationMiddleware {
  public constructor(
    private readonly accessTokenProvider: AccessTokenProvider,
  ) {}

  public handle = async (
    request: Request,
    _response: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authorizationHeader = request.header("authorization");
      const accessToken = this.readBearerToken(authorizationHeader);
      const claims = await this.accessTokenProvider.verify(accessToken);
      request.authentication = claims;
      next();
    } catch (error: unknown) {
      next(error);
    }
  };

  private readBearerToken(header: string | undefined): string {
    if (header === undefined || !header.startsWith("Bearer ")) {
      throw new AuthenticationError();
    }

    const token = header.slice("Bearer ".length).trim();

    if (token.length === 0 || token.length > 4_096) {
      throw new AuthenticationError("Invalid access token");
    }

    return token;
  }
}

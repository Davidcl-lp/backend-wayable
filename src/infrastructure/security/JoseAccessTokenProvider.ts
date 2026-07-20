import { jwtVerify, SignJWT } from "jose";
import { AuthenticationError } from "../../application/errors/AuthenticationError.js";
import {
  AccessTokenClaims,
  AccessTokenProvider,
  IssuedAccessToken,
} from "../../application/security/AccessTokenProvider.js";

interface JoseAccessTokenPayload {
  readonly sid?: unknown;
  readonly sub?: unknown;
}

export class JoseAccessTokenProvider implements AccessTokenProvider {
  private readonly secret: Uint8Array;

  public constructor(
    secret: string,
    private readonly timeToLiveMinutes: number,
    private readonly issuer: string,
    private readonly audience: string,
  ) {
    this.secret = new TextEncoder().encode(secret);
  }

  public async issue(claims: AccessTokenClaims): Promise<IssuedAccessToken> {
    const expiresAt = new Date(
      Date.now() + this.timeToLiveMinutes * 60 * 1_000,
    );
    const token = await new SignJWT({ sid: claims.sessionId })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(claims.userId)
      .setIssuer(this.issuer)
      .setAudience(this.audience)
      .setIssuedAt()
      .setExpirationTime(Math.floor(expiresAt.getTime() / 1_000))
      .sign(this.secret);

    return { token, expiresAt };
  }

  public async verify(token: string): Promise<AccessTokenClaims> {
    try {
      const verificationResult = await jwtVerify(token, this.secret, {
        algorithms: ["HS256"],
        issuer: this.issuer,
        audience: this.audience,
      });
      const payload = verificationResult.payload as JoseAccessTokenPayload;

      if (typeof payload.sub !== "string" || typeof payload.sid !== "string") {
        throw new AuthenticationError("Invalid access token claims");
      }

      return {
        userId: payload.sub,
        sessionId: payload.sid,
      };
    } catch (error: unknown) {
      if (error instanceof AuthenticationError) {
        throw error;
      }

      throw new AuthenticationError("Invalid or expired access token");
    }
  }
}

import { AuthenticationError } from "../errors/AuthenticationError.js";
import { AuthSessionRepository } from "../repositories/AuthSessionRepository.js";
import { UserAccountRepository } from "../repositories/UserAccountRepository.js";
import { AuthenticationResult } from "./AuthenticationResult.js";
import { SessionIssuer } from "./SessionIssuer.js";

export interface RefreshSessionRequest {
  readonly refreshToken: string;
}

export class RefreshSessionService {
  public constructor(
    private readonly authSessionRepository: AuthSessionRepository,
    private readonly userAccountRepository: UserAccountRepository,
    private readonly sessionIssuer: SessionIssuer,
  ) {}

  public async execute(
    request: RefreshSessionRequest,
  ): Promise<AuthenticationResult> {
    const currentSession = await this.authSessionRepository.findByRefreshToken(
      request.refreshToken,
    );

    if (currentSession === null) {
      throw new AuthenticationError("Invalid refresh token");
    }

    await this.authSessionRepository.delete(currentSession.id);

    if (currentSession.isExpired(new Date())) {
      throw new AuthenticationError("Refresh token expired");
    }

    const user = await this.userAccountRepository.findById(
      currentSession.userId,
    );

    if (user === null) {
      throw new AuthenticationError("Session user no longer exists");
    }

    return this.sessionIssuer.issue(user);
  }
}

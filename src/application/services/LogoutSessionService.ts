import { AuthSessionRepository } from "../repositories/AuthSessionRepository.js";
import { RefreshTokenProvider } from "../security/RefreshTokenProvider.js";

export class LogoutSessionService {
  public constructor(
    private readonly authSessionRepository: AuthSessionRepository,
    private readonly refreshTokenProvider: RefreshTokenProvider,
  ) {}

  public async execute(refreshToken: string | undefined): Promise<void> {
    if (refreshToken === undefined) {
      return;
    }

    await this.authSessionRepository.revokeByRefreshTokenHash(
      this.refreshTokenProvider.hash(refreshToken),
      new Date(),
    );
  }
}

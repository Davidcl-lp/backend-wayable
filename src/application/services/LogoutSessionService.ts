import { AuthSessionRepository } from "../repositories/AuthSessionRepository.js";

export class LogoutSessionService {
  public constructor(
    private readonly authSessionRepository: AuthSessionRepository,
  ) {}

  public async execute(refreshToken: string | undefined): Promise<void> {
    if (refreshToken === undefined) {
      return;
    }

    await this.authSessionRepository.deleteByRefreshToken(refreshToken);
  }
}

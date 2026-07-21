import { AuthSessionRepository } from "../repositories/AuthSessionRepository.js";

export class LogoutAllSessionsService {
  public constructor(
    private readonly authSessionRepository: AuthSessionRepository,
  ) {}

  public async execute(userId: string): Promise<void> {
    await this.authSessionRepository.revokeAllForUser(userId, new Date());
  }
}

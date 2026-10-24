import { AuthSessionRepository } from "../repositories/AuthSessionRepository.js";

export class PurgeExpiredSessionsService {
  public constructor(
    private readonly authSessionRepository: AuthSessionRepository,
    private readonly now: () => Date = (): Date => new Date(),
  ) {}

  public execute(): Promise<number> {
    return this.authSessionRepository.deleteExpiredBefore(this.now());
  }
}

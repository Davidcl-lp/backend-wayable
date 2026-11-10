import { PasswordResetRepository } from "../repositories/PasswordResetRepository.js";

export class PurgeExpiredPasswordResetsService {
  public constructor(
    private readonly passwordResetRepository: PasswordResetRepository,
    private readonly now: () => Date = (): Date => new Date(),
  ) {}

  public execute(): Promise<number> {
    return this.passwordResetRepository.deleteExpiredBefore(this.now());
  }
}

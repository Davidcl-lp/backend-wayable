import { InvalidPasswordResetTokenError } from "../errors/InvalidPasswordResetTokenError.js";
import { AuthSessionRepository } from "../repositories/AuthSessionRepository.js";
import { PasswordResetRepository } from "../repositories/PasswordResetRepository.js";
import { UserAccountRepository } from "../repositories/UserAccountRepository.js";
import { PasswordHasher } from "../security/PasswordHasher.js";
import { PasswordResetTokenProvider } from "../security/PasswordResetTokenProvider.js";

export interface ResetPasswordRequest {
  readonly token: string;
  readonly newPassword: string;
}

export class ResetPasswordService {
  public constructor(
    private readonly passwordResetRepository: PasswordResetRepository,
    private readonly userAccountRepository: UserAccountRepository,
    private readonly authSessionRepository: AuthSessionRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenProvider: PasswordResetTokenProvider,
    private readonly now: () => Date = (): Date => new Date(),
  ) {}

  public async execute(request: ResetPasswordRequest): Promise<void> {
    const now = this.now();
    const userId = await this.passwordResetRepository.consume(
      this.tokenProvider.hash(request.token),
      now,
    );
    if (userId === null) {
      throw new InvalidPasswordResetTokenError();
    }

    const passwordHash = await this.passwordHasher.hash(request.newPassword);
    const updated = await this.userAccountRepository.updatePasswordHash(userId, passwordHash);
    if (!updated) {
      throw new InvalidPasswordResetTokenError();
    }

    await this.authSessionRepository.revokeAllForUser(userId, now);
  }
}

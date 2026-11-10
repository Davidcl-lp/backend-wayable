import { EmailSender } from "../email/EmailSender.js";
import { PasswordResetEmailComposer } from "../email/PasswordResetEmailComposer.js";
import { PasswordResetRepository } from "../repositories/PasswordResetRepository.js";
import { UserAccountRepository } from "../repositories/UserAccountRepository.js";
import { PasswordResetTokenProvider } from "../security/PasswordResetTokenProvider.js";

export interface PasswordResetPolicy {
  readonly linkValidMinutes: number;
  readonly minimumSecondsBetweenEmails: number;
}

export interface RequestPasswordResetRequest {
  readonly email: string;
}

export class RequestPasswordResetService {
  public constructor(
    private readonly userAccountRepository: UserAccountRepository,
    private readonly passwordResetRepository: PasswordResetRepository,
    private readonly tokenProvider: PasswordResetTokenProvider,
    private readonly emailSender: EmailSender,
    private readonly emailComposer: PasswordResetEmailComposer,
    private readonly policy: PasswordResetPolicy,
    private readonly now: () => Date = (): Date => new Date(),
  ) {}

  public async execute(request: RequestPasswordResetRequest): Promise<void> {
    const user = await this.userAccountRepository.findByEmail(
      request.email.trim().toLowerCase(),
    );
    if (user === null) {
      return;
    }

    const now = this.now();
    const latestRequestAt = await this.passwordResetRepository.findLatestRequestAt(user.id);
    if (
      latestRequestAt !== null &&
      now.getTime() - latestRequestAt.getTime() <
        this.policy.minimumSecondsBetweenEmails * 1_000
    ) {
      return;
    }

    const issued = this.tokenProvider.issue();
    await this.passwordResetRepository.replaceForUser(
      {
        userId: user.id,
        tokenHash: issued.tokenHash,
        expiresAt: new Date(now.getTime() + this.policy.linkValidMinutes * 60_000),
      },
      now,
    );

    try {
      await this.emailSender.send(
        this.emailComposer.compose({
          to: user.email,
          displayName: user.displayName,
          token: issued.token,
          validForMinutes: this.policy.linkValidMinutes,
        }),
      );
    } catch (error: unknown) {
      console.error("Password reset email could not be sent", error);
    }
  }
}

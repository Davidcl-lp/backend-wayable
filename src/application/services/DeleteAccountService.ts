import { AuthenticationError } from "../errors/AuthenticationError.js";
import { UserAccountRepository } from "../repositories/UserAccountRepository.js";
import { PasswordHasher } from "../security/PasswordHasher.js";
import { EvidenceStorage } from "../storage/EvidenceStorage.js";

export interface DeleteAccountRequest {
  readonly userId: string;
  readonly password: string;
}

export class DeleteAccountService {
  public constructor(
    private readonly userAccountRepository: UserAccountRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly evidenceStorage: EvidenceStorage,
  ) {}

  public async execute(request: DeleteAccountRequest): Promise<void> {
    const user = await this.userAccountRepository.findById(request.userId);
    if (user === null) {
      throw new AuthenticationError();
    }

    const passwordMatches = await this.passwordHasher.verify(
      user.passwordHash,
      request.password,
    );
    if (!passwordMatches) {
      throw new AuthenticationError("Invalid password");
    }

    const deleted = await this.userAccountRepository.delete(user.id);
    if (deleted === null) {
      return;
    }

    const results = await Promise.allSettled(
      deleted.evidenceImageUrls.map(
        (imageUrl: string): Promise<void> =>
          this.evidenceStorage.deleteObstacleImage(imageUrl),
      ),
    );
    results.forEach((result: PromiseSettledResult<void>, index: number): void => {
      if (result.status === "rejected") {
        console.error(
          `Could not delete evidence ${deleted.evidenceImageUrls[index]} of an erased account`,
          result.reason,
        );
      }
    });
  }
}

import { AuthenticationError } from "../errors/AuthenticationError.js";
import { UserAccountRepository } from "../repositories/UserAccountRepository.js";
import { AccessibilityProfileType } from "../../domain/models/AccessibilityProfileType.js";
import { PublicUserAccount } from "../../domain/models/UserAccount.js";

export interface UpdateAccessibilityProfileRequest {
  readonly userId: string;
  readonly accessibilityProfile: AccessibilityProfileType | null;
}

export class UpdateAccessibilityProfileService {
  public constructor(
    private readonly userAccountRepository: UserAccountRepository,
  ) {}

  public async execute(
    request: UpdateAccessibilityProfileRequest,
  ): Promise<PublicUserAccount> {
    const user = await this.userAccountRepository.updateAccessibilityProfile(
      request.userId,
      request.accessibilityProfile,
    );

    if (user === null) {
      throw new AuthenticationError();
    }

    return user.toPublicAccount();
  }
}

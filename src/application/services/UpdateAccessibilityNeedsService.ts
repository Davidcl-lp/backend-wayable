import { AuthenticationError } from "../errors/AuthenticationError.js";
import { UserAccountRepository } from "../repositories/UserAccountRepository.js";
import { PublicUserAccount } from "../../domain/models/UserAccount.js";
import {
  AccessibilityNeedsChoice,
  toStoredAccessibilityNeeds,
} from "./AccessibilityNeedsConsent.js";

export interface UpdateAccessibilityNeedsRequest extends AccessibilityNeedsChoice {
  readonly userId: string;
}

export class UpdateAccessibilityNeedsService {
  public constructor(
    private readonly userAccountRepository: UserAccountRepository,
    private readonly now: () => Date = (): Date => new Date(),
  ) {}

  public async execute(
    request: UpdateAccessibilityNeedsRequest,
  ): Promise<PublicUserAccount> {
    const user = await this.userAccountRepository.updateStoredNeeds(
      request.userId,
      toStoredAccessibilityNeeds(request, this.now()),
    );

    if (user === null) {
      throw new AuthenticationError();
    }

    return user.toPublicAccount();
  }
}

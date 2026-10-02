import { EmailAlreadyRegisteredError } from "../errors/EmailAlreadyRegisteredError.js";
import { UserAccountRepository } from "../repositories/UserAccountRepository.js";
import { PasswordHasher } from "../security/PasswordHasher.js";
import {
  AuthenticationContext,
  AuthenticationResult,
} from "./AuthenticationResult.js";
import {
  AccessibilityNeedsChoice,
  toStoredAccessibilityNeeds,
} from "./AccessibilityNeedsConsent.js";
import { SessionIssuer } from "./SessionIssuer.js";

export interface RegisterUserRequest
  extends AuthenticationContext,
    AccessibilityNeedsChoice {
  readonly email: string;
  readonly displayName: string;
  readonly password: string;
}

export class RegisterUserService {
  public constructor(
    private readonly userAccountRepository: UserAccountRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly sessionIssuer: SessionIssuer,
    private readonly now: () => Date = (): Date => new Date(),
  ) {}

  public async execute(
    request: RegisterUserRequest,
  ): Promise<AuthenticationResult> {
    const storedNeeds = toStoredAccessibilityNeeds(request, this.now());
    const normalizedEmail = request.email.trim().toLowerCase();
    const existingUser =
      await this.userAccountRepository.findByEmail(normalizedEmail);

    if (existingUser !== null) {
      throw new EmailAlreadyRegisteredError();
    }

    const passwordHash = await this.passwordHasher.hash(request.password);
    const user = await this.userAccountRepository.create({
      email: normalizedEmail,
      displayName: request.displayName.trim(),
      passwordHash,
      storedNeeds,
    });

    if (user === null) {
      throw new EmailAlreadyRegisteredError();
    }

    return this.sessionIssuer.issue(user, request);
  }
}

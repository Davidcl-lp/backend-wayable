import { AccessibilityProfileType } from "../../domain/models/AccessibilityProfileType.js";
import { EmailAlreadyRegisteredError } from "../errors/EmailAlreadyRegisteredError.js";
import { UserAccountRepository } from "../repositories/UserAccountRepository.js";
import { PasswordHasher } from "../security/PasswordHasher.js";
import {
  AuthenticationContext,
  AuthenticationResult,
} from "./AuthenticationResult.js";
import { SessionIssuer } from "./SessionIssuer.js";

export interface RegisterUserRequest extends AuthenticationContext {
  readonly email: string;
  readonly displayName: string;
  readonly password: string;
  readonly accessibilityProfile: AccessibilityProfileType | null;
}

export class RegisterUserService {
  public constructor(
    private readonly userAccountRepository: UserAccountRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly sessionIssuer: SessionIssuer,
  ) {}

  public async execute(
    request: RegisterUserRequest,
  ): Promise<AuthenticationResult> {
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
      accessibilityProfile: request.accessibilityProfile,
    });

    if (user === null) {
      throw new EmailAlreadyRegisteredError();
    }

    return this.sessionIssuer.issue(user, request);
  }
}

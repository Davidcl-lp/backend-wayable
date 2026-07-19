import { AuthenticationError } from "../errors/AuthenticationError.js";
import { UserAccountRepository } from "../repositories/UserAccountRepository.js";
import { PasswordHasher } from "../security/PasswordHasher.js";
import {
  AuthenticationContext,
  AuthenticationResult,
} from "./AuthenticationResult.js";
import { SessionIssuer } from "./SessionIssuer.js";

export interface LoginUserRequest extends AuthenticationContext {
  readonly email: string;
  readonly password: string;
}

export class LoginUserService {
  public constructor(
    private readonly userAccountRepository: UserAccountRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly sessionIssuer: SessionIssuer,
  ) {}

  public async execute(
    request: LoginUserRequest,
  ): Promise<AuthenticationResult> {
    const normalizedEmail = request.email.trim().toLowerCase();
    const user = await this.userAccountRepository.findByEmail(normalizedEmail);

    if (user === null) {
      await this.passwordHasher.hash(request.password);
      throw new AuthenticationError("Invalid email or password");
    }

    const passwordMatches = await this.passwordHasher.verify(
      user.passwordHash,
      request.password,
    );

    if (!passwordMatches) {
      throw new AuthenticationError("Invalid email or password");
    }

    return this.sessionIssuer.issue(user, request);
  }
}

import { AuthenticationError } from "../errors/AuthenticationError.js";
import { UserAccountRepository } from "../repositories/UserAccountRepository.js";
import { PublicUserAccount } from "../../domain/models/UserAccount.js";

export class GetCurrentUserService {
  public constructor(
    private readonly userAccountRepository: UserAccountRepository,
  ) {}

  public async execute(userId: string): Promise<PublicUserAccount> {
    const user = await this.userAccountRepository.findById(userId);

    if (user === null) {
      throw new AuthenticationError();
    }

    return user.toPublicAccount();
  }
}

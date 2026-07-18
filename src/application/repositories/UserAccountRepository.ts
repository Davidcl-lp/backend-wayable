import { UserAccount } from "../../domain/models/UserAccount.js";

export interface CreateUserAccountData {
  readonly email: string;
  readonly displayName: string;
  readonly passwordHash: string;
}

export interface UserAccountRepository {
  findById(userId: string): Promise<UserAccount | null>;
  findByEmail(email: string): Promise<UserAccount | null>;
  create(data: CreateUserAccountData): Promise<UserAccount | null>;
}

import {
  StoredAccessibilityNeeds,
  UserAccount,
} from "../../domain/models/UserAccount.js";

export interface CreateUserAccountData {
  readonly email: string;
  readonly displayName: string;
  readonly passwordHash: string;
  readonly storedNeeds: StoredAccessibilityNeeds | null;
}

export interface DeletedAccountData {
  readonly evidenceImageUrls: readonly string[];
}

export interface UserAccountRepository {
  findById(userId: string): Promise<UserAccount | null>;
  findByEmail(email: string): Promise<UserAccount | null>;
  create(data: CreateUserAccountData): Promise<UserAccount | null>;
  updateStoredNeeds(
    userId: string,
    storedNeeds: StoredAccessibilityNeeds | null,
  ): Promise<UserAccount | null>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<boolean>;
  delete(userId: string): Promise<DeletedAccountData | null>;
}

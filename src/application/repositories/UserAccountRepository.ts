import { AccessibilityProfileType } from "../../domain/models/AccessibilityProfileType.js";
import { UserAccount } from "../../domain/models/UserAccount.js";

export interface CreateUserAccountData {
  readonly email: string;
  readonly displayName: string;
  readonly passwordHash: string;
  readonly accessibilityProfile: AccessibilityProfileType | null;
}

export interface UserAccountRepository {
  findById(userId: string): Promise<UserAccount | null>;
  findByEmail(email: string): Promise<UserAccount | null>;
  create(data: CreateUserAccountData): Promise<UserAccount | null>;
  updateAccessibilityProfile(
    userId: string,
    accessibilityProfile: AccessibilityProfileType | null,
  ): Promise<UserAccount | null>;
}

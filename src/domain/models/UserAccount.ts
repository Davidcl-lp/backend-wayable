import { AccessibilityProfileType } from "./AccessibilityProfileType.js";

export interface UserAccountData {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly passwordHash: string;
  readonly accessibilityProfile: AccessibilityProfileType | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface PublicUserAccount {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly accessibilityProfile: AccessibilityProfileType | null;
  readonly createdAt: Date;
}

export class UserAccount {
  public readonly id: string;
  public readonly email: string;
  public readonly displayName: string;
  public readonly passwordHash: string;
  public readonly accessibilityProfile: AccessibilityProfileType | null;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  public constructor(data: UserAccountData) {
    this.id = data.id;
    this.email = data.email;
    this.displayName = data.displayName;
    this.passwordHash = data.passwordHash;
    this.accessibilityProfile = data.accessibilityProfile;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }

  public toPublicAccount(): PublicUserAccount {
    return {
      id: this.id,
      email: this.email,
      displayName: this.displayName,
      accessibilityProfile: this.accessibilityProfile,
      createdAt: this.createdAt,
    };
  }
}

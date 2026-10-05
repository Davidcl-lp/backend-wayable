import { AccessibilityNeeds } from "./AccessibilityNeeds.js";
import {
  AccessibilityProfileType,
  accessibilityProfileTypes,
} from "./AccessibilityProfileType.js";
import { HealthDataConsent } from "./HealthDataConsent.js";

export const userAccessibilityProfileTypes = accessibilityProfileTypes;
export type UserAccessibilityProfileType = AccessibilityProfileType;

export interface StoredAccessibilityNeeds {
  readonly needs: AccessibilityNeeds;
  readonly consent: HealthDataConsent;
}

export interface UserAccountData {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly passwordHash: string;
  readonly storedNeeds: StoredAccessibilityNeeds | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface PublicUserAccount {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly accessibilityProfiles: readonly UserAccessibilityProfileType[];
  readonly healthDataConsentGrantedAt: Date | null;
  readonly createdAt: Date;
}

export class UserAccount {
  public readonly id: string;
  public readonly email: string;
  public readonly displayName: string;
  public readonly passwordHash: string;
  public readonly storedNeeds: StoredAccessibilityNeeds | null;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  public constructor(data: UserAccountData) {
    this.id = data.id;
    this.email = data.email;
    this.displayName = data.displayName;
    this.passwordHash = data.passwordHash;
    this.storedNeeds = data.storedNeeds;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }

  public toPublicAccount(): PublicUserAccount {
    return {
      id: this.id,
      email: this.email,
      displayName: this.displayName,
      accessibilityProfiles: this.storedNeeds?.needs.profiles ?? [],
      healthDataConsentGrantedAt: this.storedNeeds?.consent.grantedAt ?? null,
      createdAt: this.createdAt,
    };
  }
}

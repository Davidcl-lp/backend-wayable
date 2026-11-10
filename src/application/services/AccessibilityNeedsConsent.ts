import { HealthDataConsentRequiredError } from "../errors/HealthDataConsentRequiredError.js";
import { currentPrivacyPolicyVersion } from "../privacy/PrivacyPolicy.js";
import { AccessibilityNeeds } from "../../domain/models/AccessibilityNeeds.js";
import { AccessibilityProfileType } from "../../domain/models/AccessibilityProfileType.js";
import { StoredAccessibilityNeeds } from "../../domain/models/UserAccount.js";

export interface AccessibilityNeedsChoice {
  readonly accessibilityProfiles: readonly AccessibilityProfileType[];
  readonly healthDataConsent: boolean;
}

export function toStoredAccessibilityNeeds(
  choice: AccessibilityNeedsChoice,
  now: Date,
): StoredAccessibilityNeeds | null {
  if (choice.accessibilityProfiles.length === 0) {
    return null;
  }

  if (!choice.healthDataConsent) {
    throw new HealthDataConsentRequiredError();
  }

  return {
    needs: AccessibilityNeeds.of(choice.accessibilityProfiles),
    consent: { grantedAt: now, policyVersion: currentPrivacyPolicyVersion },
  };
}

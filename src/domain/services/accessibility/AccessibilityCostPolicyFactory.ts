import { AccessibilityNeeds } from "../../models/AccessibilityNeeds.js";
import { AccessibilityProfileType } from "../../models/AccessibilityProfileType.js";
import { AccessibilityCostPolicy } from "./AccessibilityCostPolicy.js";
import { CombinedAccessibilityCostPolicy } from "./CombinedAccessibilityCostPolicy.js";
import { ProfileAccessibilityCostPolicy } from "./ProfileAccessibilityCostPolicy.js";

export class AccessibilityCostPolicyFactory {
  public create(needs: AccessibilityNeeds): AccessibilityCostPolicy {
    const profilePolicies = needs.profiles.map(
      (profile: AccessibilityProfileType): AccessibilityCostPolicy =>
        new ProfileAccessibilityCostPolicy(profile),
    );
    const [onlyPolicy] = profilePolicies;
    return profilePolicies.length === 1 && onlyPolicy !== undefined
      ? onlyPolicy
      : new CombinedAccessibilityCostPolicy(needs, profilePolicies);
  }
}

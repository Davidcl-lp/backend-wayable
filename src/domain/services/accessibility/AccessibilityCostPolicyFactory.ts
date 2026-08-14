import { AccessibilityProfileType } from "../../models/AccessibilityProfileType.js";
import { AccessibilityCostPolicy } from "./AccessibilityCostPolicy.js";
import { ProfileAccessibilityCostPolicy } from "./ProfileAccessibilityCostPolicy.js";

export class AccessibilityCostPolicyFactory {
  public create(profile: AccessibilityProfileType): AccessibilityCostPolicy {
    return new ProfileAccessibilityCostPolicy(profile);
  }
}

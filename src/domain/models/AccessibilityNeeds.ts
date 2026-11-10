import {
  AccessibilityProfileType,
  accessibilityProfileTypes,
} from "./AccessibilityProfileType.js";

export class AccessibilityNeeds {
  public readonly profiles: readonly AccessibilityProfileType[];

  private constructor(profiles: readonly AccessibilityProfileType[]) {
    this.profiles = profiles;
  }

  public static of(
    profiles: readonly AccessibilityProfileType[],
  ): AccessibilityNeeds {
    const uniqueProfiles = accessibilityProfileTypes.filter(
      (profile: AccessibilityProfileType): boolean => profiles.includes(profile),
    );
    if (uniqueProfiles.length === 0) {
      throw new RangeError("At least one accessibility profile is required.");
    }
    return new AccessibilityNeeds(uniqueProfiles);
  }

  public includes(profile: AccessibilityProfileType): boolean {
    return this.profiles.includes(profile);
  }

  public includesAny(profiles: readonly AccessibilityProfileType[]): boolean {
    return profiles.some((profile: AccessibilityProfileType): boolean =>
      this.includes(profile),
    );
  }
}

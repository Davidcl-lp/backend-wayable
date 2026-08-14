export const accessibilityProfileTypes = [
  "wheelchair",
  "reduced_mobility",
  "visual_impairment",
  "hearing_impairment",
  "cognitive_disability",
] as const;

export type AccessibilityProfileType =
  (typeof accessibilityProfileTypes)[number];

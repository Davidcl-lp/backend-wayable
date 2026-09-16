export const accessibilityWarningCodes = [
  "unknown_surface",
  "unknown_smoothness",
  "unknown_incline",
  "unknown_width",
  "unknown_crossing_kerb",
  "rough_surface",
  "steep_incline",
  "narrow_path",
  "stairs",
  "unregulated_crossing",
  "unmarked_crossing",
  "missing_tactile_paving",
  "missing_accessible_signal",
  "unlit_segment",
  "uncertain_barrier",
  "complex_turn",
  "complex_environment",
  "community_obstacle_reported",
] as const;

export type AccessibilityWarningCode =
  (typeof accessibilityWarningCodes)[number];

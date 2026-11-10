export const placeAccessibilityQuestionIds = [
  "step_free_entrance",
  "wide_doors",
  "lift_or_single_floor",
  "accessible_toilet",
  "reserved_parking",
  "seating",
  "tactile_guidance",
  "braille_signage",
  "good_lighting_contrast",
  "guide_dogs_welcome",
  "visual_alerts",
  "hearing_loop",
  "sign_language",
  "written_communication",
  "clear_pictogram_signage",
  "easy_read_information",
  "quiet_environment",
  "helpful_staff",
] as const;

export type PlaceAccessibilityQuestionId = (typeof placeAccessibilityQuestionIds)[number];

export function isPlaceAccessibilityQuestionId(value: string): value is PlaceAccessibilityQuestionId {
  return (placeAccessibilityQuestionIds as readonly string[]).includes(value);
}

export interface PlaceQuestionTally {
  readonly questionId: PlaceAccessibilityQuestionId;
  readonly yes: number;
  readonly no: number;
}

export type OwnPlaceAnswers = Partial<Record<PlaceAccessibilityQuestionId, boolean>>;

import { AccessibilityAnswer, OpeningStatus } from "./PlaceDetails.js";
import { PlaceReviewSummary } from "./PlaceReview.js";

export const placeCategoryGroups = [
  "food",
  "health",
  "shopping",
  "culture",
  "leisure",
  "services",
  "lodging",
  "toilets",
] as const;

export type PlaceCategoryGroup = (typeof placeCategoryGroups)[number];

export function isPlaceCategoryGroup(value: string): value is PlaceCategoryGroup {
  return (placeCategoryGroups as readonly string[]).includes(value);
}

export interface NearbyPlace {
  readonly placeId: string;
  readonly name: string;
  readonly group: PlaceCategoryGroup;
  readonly category: string | null;
  readonly address: string | null;
  readonly latitude: number;
  readonly longitude: number;
  readonly distanceMeters: number;
  readonly wheelchair: AccessibilityAnswer;
  readonly openingStatus: OpeningStatus | null;
  readonly reviewSummary: PlaceReviewSummary;
}

export const minimumAccessibilityRating = 1;
export const maximumAccessibilityRating = 5;
export const maximumReviewCommentLength = 1_000;

export class AccessibilityRating {
  private constructor(public readonly value: number) {}

  public static of(value: number): AccessibilityRating {
    if (
      !Number.isInteger(value) ||
      value < minimumAccessibilityRating ||
      value > maximumAccessibilityRating
    ) {
      throw new RangeError("An accessibility rating is a whole number from 1 to 5.");
    }
    return new AccessibilityRating(value);
  }
}

export interface PlaceReview {
  readonly id: string;
  readonly placeId: string;
  readonly authorId: string;
  readonly authorDisplayName: string;
  readonly rating: AccessibilityRating;
  readonly comment: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface PlaceReviewSummary {
  readonly reviewCount: number;
  readonly averageRating: number | null;
}

export function normalizeReviewComment(comment: string | null | undefined): string | null {
  if (comment === null || comment === undefined) return null;
  const normalized = comment
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (normalized.length > maximumReviewCommentLength) {
    throw new RangeError(`A review comment has at most ${maximumReviewCommentLength} characters.`);
  }
  return normalized.length === 0 ? null : normalized;
}

export interface RatedPlace {
  readonly placeId: string;
  readonly name: string;
  readonly category: string | null;
  readonly latitude: number;
  readonly longitude: number;
  readonly summary: PlaceReviewSummary;
}

export interface ReviewedPlaceSnapshot {
  readonly placeId: string;
  readonly name: string;
  readonly category: string | null;
  readonly latitude: number;
  readonly longitude: number;
}

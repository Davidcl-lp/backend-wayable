import {
  AccessibilityRating,
  PlaceReview,
  PlaceReviewSummary,
  ReviewedPlaceSnapshot,
} from "../../domain/models/PlaceReview.js";

export interface SavePlaceReviewData {
  readonly placeId: string;
  readonly authorId: string;
  readonly rating: AccessibilityRating;
  readonly comment: string | null;
  readonly place: ReviewedPlaceSnapshot;
}

export interface PlaceReviewPage {
  readonly reviews: readonly PlaceReview[];
  readonly nextCursor: string | null;
}

export interface PlaceReviewRepository {
  save(data: SavePlaceReviewData): Promise<PlaceReview>;
  delete(placeId: string, authorId: string): Promise<boolean>;
  summarize(placeId: string): Promise<PlaceReviewSummary>;
  summarizeMany(placeIds: readonly string[]): Promise<Map<string, PlaceReviewSummary>>;
  list(placeId: string, limit: number, cursor: string | null): Promise<PlaceReviewPage>;
}

import { describe, expect, it } from "vitest";
import { InvalidPlaceReviewError, PlaceNotFoundError } from "../../src/application/errors/PlaceErrors.js";
import { FoundPlace, PlaceDetailsRepository } from "../../src/application/repositories/PlaceDetailsRepository.js";
import {
  PlaceReviewPage,
  PlaceReviewRepository,
  SavePlaceReviewData,
} from "../../src/application/repositories/PlaceReviewRepository.js";
import {
  DeletePlaceReviewService,
  ListPlaceReviewsService,
  WritePlaceReviewService,
} from "../../src/application/services/PlaceReviewServices.js";
import { GeoCoordinate } from "../../src/domain/models/GeoCoordinate.js";
import {
  AccessibilityRating,
  normalizeReviewComment,
  PlaceReview,
  PlaceReviewSummary,
  ReviewedPlaceSnapshot,
} from "../../src/domain/models/PlaceReview.js";

describe("place review rules", (): void => {
  it("accepts whole ratings from 1 to 5 only", (): void => {
    expect(AccessibilityRating.of(1).value).toBe(1);
    expect(AccessibilityRating.of(5).value).toBe(5);
    for (const invalid of [0, 6, 3.5, Number.NaN]) {
      expect((): AccessibilityRating => AccessibilityRating.of(invalid)).toThrow(RangeError);
    }
  });

  it("tidies comments and turns blank ones into no comment", (): void => {
    expect(normalizeReviewComment("  Rampa   en la\r\n\n\n\nentrada lateral  ")).toBe(
      "Rampa en la\n\nentrada lateral",
    );
    expect(normalizeReviewComment("   ")).toBeNull();
    expect(normalizeReviewComment(undefined)).toBeNull();
    expect((): string | null => normalizeReviewComment("a".repeat(1_001))).toThrow(RangeError);
  });
});

describe("place review services", (): void => {
  it("publishes one review per person and replaces it when edited", async (): Promise<void> => {
    const reviews = new InMemoryPlaceReviewRepository();
    const write = new WritePlaceReviewService(reviews, new KnownPlaces(["node-1"]));

    await write.execute({ placeId: "node-1", authorId: "ana", rating: 2, comment: "Escalón en la puerta" });
    await write.execute({ placeId: "node-1", authorId: "ana", rating: 4, comment: "Han puesto rampa" });
    await write.execute({ placeId: "node-1", authorId: "luis", rating: 5 });

    const result = await new ListPlaceReviewsService(reviews).execute("node-1", null);
    expect(result.summary).toEqual({ reviewCount: 2, averageRating: 4.5 });
    expect(result.reviews.map((review: PlaceReview): string | null => review.comment)).toContain("Han puesto rampa");
  });

  it("rejects reviews of places that are not on the map", async (): Promise<void> => {
    const write = new WritePlaceReviewService(new InMemoryPlaceReviewRepository(), new KnownPlaces([]));

    await expect(
      write.execute({ placeId: "node-404", authorId: "ana", rating: 3 }),
    ).rejects.toBeInstanceOf(PlaceNotFoundError);
  });

  it("rejects ratings outside 1–5 with a validation error", async (): Promise<void> => {
    const write = new WritePlaceReviewService(new InMemoryPlaceReviewRepository(), new KnownPlaces(["node-1"]));

    await expect(
      write.execute({ placeId: "node-1", authorId: "ana", rating: 7 }),
    ).rejects.toBeInstanceOf(InvalidPlaceReviewError);
  });

  it("lets people remove their own review", async (): Promise<void> => {
    const reviews = new InMemoryPlaceReviewRepository();
    await new WritePlaceReviewService(reviews, new KnownPlaces(["node-1"])).execute({
      placeId: "node-1",
      authorId: "ana",
      rating: 3,
    });

    await new DeletePlaceReviewService(reviews).execute("node-1", "ana");

    expect(await reviews.summarize("node-1")).toEqual({ reviewCount: 0, averageRating: null });
  });
});

class KnownPlaces implements PlaceDetailsRepository {
  public constructor(private readonly placeIds: readonly string[]) {}

  public async findById(placeId: string): Promise<FoundPlace | null> {
    if (!this.placeIds.includes(placeId)) return null;
    return {
      details: {
        id: placeId,
        name: "Sitio",
        coordinate: new GeoCoordinate(28.1, -15.4),
        openingHours: null,
        accessibility: { entrance: "unknown", toilets: "unknown" },
      },
      photoReference: null,
    };
  }
}

class InMemoryPlaceReviewRepository implements PlaceReviewRepository {
  private readonly reviews: PlaceReview[] = [];
  private readonly places = new Map<string, ReviewedPlaceSnapshot>();

  public forgetPlaces(): void {
    this.places.clear();
  }

  public async save(data: SavePlaceReviewData): Promise<PlaceReview> {
    const now = new Date();
    const existingIndex = this.reviews.findIndex(
      (review: PlaceReview): boolean => review.placeId === data.placeId && review.authorId === data.authorId,
    );
    const review: PlaceReview = {
      id: `${data.placeId}-${data.authorId}`,
      placeId: data.placeId,
      authorId: data.authorId,
      authorDisplayName: data.authorId,
      rating: data.rating,
      comment: data.comment,
      createdAt: now,
      updatedAt: now,
    };
    this.places.set(data.place.placeId, data.place);
    if (existingIndex >= 0) this.reviews[existingIndex] = review;
    else this.reviews.push(review);
    return review;
  }

  public async delete(placeId: string, authorId: string): Promise<boolean> {
    const index = this.reviews.findIndex(
      (review: PlaceReview): boolean => review.placeId === placeId && review.authorId === authorId,
    );
    if (index < 0) return false;
    this.reviews.splice(index, 1);
    return true;
  }

  public async summarize(placeId: string): Promise<PlaceReviewSummary> {
    const ratings = this.forPlace(placeId).map((review: PlaceReview): number => review.rating.value);
    return {
      reviewCount: ratings.length,
      averageRating: ratings.length === 0
        ? null
        : Math.round((ratings.reduce((sum: number, value: number): number => sum + value, 0) / ratings.length) * 10) / 10,
    };
  }

  public async summarizeMany(placeIds: readonly string[]): Promise<Map<string, PlaceReviewSummary>> {
    const summaries = new Map<string, PlaceReviewSummary>();
    for (const placeId of placeIds) {
      const summary = await this.summarize(placeId);
      if (summary.reviewCount > 0) summaries.set(placeId, summary);
    }
    return summaries;
  }

  public async list(placeId: string, limit: number, _cursor: string | null): Promise<PlaceReviewPage> {
    return { reviews: this.forPlace(placeId).slice(0, limit), nextCursor: null };
  }

  private forPlace(placeId: string): PlaceReview[] {
    return this.reviews.filter((review: PlaceReview): boolean => review.placeId === placeId);
  }
}

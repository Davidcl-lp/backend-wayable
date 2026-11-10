import { InvalidPlaceReviewError, PlaceNotFoundError } from "../errors/PlaceErrors.js";
import { FoundPlace, PlaceDetailsRepository } from "../repositories/PlaceDetailsRepository.js";
import {
  MapArea,
  PlaceReviewPage,
  PlaceReviewRepository,
} from "../repositories/PlaceReviewRepository.js";
import {
  AccessibilityRating,
  normalizeReviewComment,
  PlaceReview,
  PlaceReviewSummary,
  RatedPlace,
  ReviewedPlaceSnapshot,
} from "../../domain/models/PlaceReview.js";

export interface PlaceReviewsResult extends PlaceReviewPage {
  readonly summary: PlaceReviewSummary;
}

const reviewsPerPage = 20;

export class ListPlaceReviewsService {
  public constructor(private readonly reviewRepository: PlaceReviewRepository) {}

  public async execute(placeId: string, cursor: string | null): Promise<PlaceReviewsResult> {
    const [summary, page] = await Promise.all([
      this.reviewRepository.summarize(placeId),
      this.reviewRepository.list(placeId, reviewsPerPage, cursor),
    ]);
    return { summary, ...page };
  }
}

export interface WritePlaceReviewRequest {
  readonly placeId: string;
  readonly authorId: string;
  readonly rating: number;
  readonly comment?: string | null;
}

export class WritePlaceReviewService {
  public constructor(
    private readonly reviewRepository: PlaceReviewRepository,
    private readonly placeDetailsRepository: PlaceDetailsRepository,
  ) {}

  public async execute(request: WritePlaceReviewRequest): Promise<PlaceReview> {
    let rating: AccessibilityRating;
    let comment: string | null;
    try {
      rating = AccessibilityRating.of(request.rating);
      comment = normalizeReviewComment(request.comment);
    } catch (error: unknown) {
      throw new InvalidPlaceReviewError(error instanceof Error ? error.message : "Invalid review");
    }
    const place = await this.placeDetailsRepository.findById(request.placeId);
    if (place === null) {
      throw new PlaceNotFoundError();
    }
    return this.reviewRepository.save({
      placeId: request.placeId,
      authorId: request.authorId,
      rating,
      comment,
      place: toSnapshot(place),
    });
  }
}

export class DeletePlaceReviewService {
  public constructor(private readonly reviewRepository: PlaceReviewRepository) {}

  public async execute(placeId: string, authorId: string): Promise<void> {
    await this.reviewRepository.delete(placeId, authorId);
  }
}

const maximumAreaSpanDegrees = 0.4;
const maximumRatedPlaces = 300;

export class ListRatedPlacesService {
  public constructor(private readonly reviewRepository: PlaceReviewRepository) {}

  public execute(area: MapArea): Promise<RatedPlace[]> {
    if (area.north - area.south > maximumAreaSpanDegrees || area.east - area.west > maximumAreaSpanDegrees) {
      return Promise.resolve([]);
    }
    return this.reviewRepository.findRatedPlaces(area, maximumRatedPlaces);
  }
}

export class BackfillReviewedPlacesService {
  public constructor(
    private readonly reviewRepository: PlaceReviewRepository,
    private readonly placeDetailsRepository: PlaceDetailsRepository,
  ) {}

  public async execute(): Promise<number> {
    const placeIds = await this.reviewRepository.findPlacesWithoutSnapshot(100);
    let recorded = 0;
    for (const placeId of placeIds) {
      const place = await this.placeDetailsRepository.findById(placeId).catch((): null => null);
      if (place === null) continue;
      await this.reviewRepository.recordPlace(toSnapshot(place));
      recorded += 1;
    }
    return recorded;
  }
}

function toSnapshot(place: FoundPlace): ReviewedPlaceSnapshot {
  return {
    placeId: place.details.id,
    name: place.details.name,
    category: place.details.category ?? null,
    latitude: place.details.coordinate.latitude,
    longitude: place.details.coordinate.longitude,
  };
}

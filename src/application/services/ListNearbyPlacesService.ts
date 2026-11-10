import { NearbyPlaceCandidate, NearbyPlaceRepository } from "../repositories/NearbyPlaceRepository.js";
import { PlaceReviewRepository } from "../repositories/PlaceReviewRepository.js";
import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import { NearbyPlace, PlaceCategoryGroup } from "../../domain/models/NearbyPlace.js";
import { PlaceReviewSummary } from "../../domain/models/PlaceReview.js";

export interface ListNearbyPlacesRequest {
  readonly center: GeoCoordinate;
  readonly group: PlaceCategoryGroup | null;
  readonly radiusMeters?: number;
}

export const defaultNearbyRadiusMeters = 1_000;
export const maximumNearbyRadiusMeters = 3_000;
const maximumNearbyPlaces = 80;
const noReviews: PlaceReviewSummary = { reviewCount: 0, averageRating: null };

export class ListNearbyPlacesService {
  public constructor(
    private readonly nearbyPlaceRepository: NearbyPlaceRepository,
    private readonly reviewRepository: PlaceReviewRepository,
  ) {}

  public async execute(request: ListNearbyPlacesRequest): Promise<NearbyPlace[]> {
    const radiusMeters = Math.min(request.radiusMeters ?? defaultNearbyRadiusMeters, maximumNearbyRadiusMeters);
    const candidates = await this.nearbyPlaceRepository.findNearby({
      center: request.center,
      radiusMeters,
      group: request.group,
    });
    const nearest = candidates
      .map((candidate: NearbyPlaceCandidate): { candidate: NearbyPlaceCandidate; distance: number } => ({
        candidate,
        distance: request.center.distanceTo(candidate.place.details.coordinate),
      }))
      .filter((entry): boolean => entry.distance <= radiusMeters)
      .sort((first, second): number => first.distance - second.distance)
      .slice(0, maximumNearbyPlaces);
    const summaries = await this.reviewRepository.summarizeMany(
      nearest.map((entry): string => entry.candidate.place.details.id),
    );

    return nearest.map(({ candidate, distance }): NearbyPlace => {
      const details = candidate.place.details;
      return {
        placeId: details.id,
        name: details.name,
        group: candidate.group,
        category: details.category ?? null,
        address: details.address ?? null,
        latitude: details.coordinate.latitude,
        longitude: details.coordinate.longitude,
        distanceMeters: Math.round(distance),
        wheelchair: details.accessibility.entrance,
        openingStatus: details.openingHours?.status ?? null,
        reviewSummary: summaries.get(details.id) ?? noReviews,
      };
    });
  }
}

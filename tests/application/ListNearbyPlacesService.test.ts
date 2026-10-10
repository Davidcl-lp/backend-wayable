import { describe, expect, it } from "vitest";
import {
  NearbyPlaceCandidate,
  NearbyPlaceQuery,
  NearbyPlaceRepository,
} from "../../src/application/repositories/NearbyPlaceRepository.js";
import { PlaceReviewRepository } from "../../src/application/repositories/PlaceReviewRepository.js";
import { ListNearbyPlacesService } from "../../src/application/services/ListNearbyPlacesService.js";
import { GeoCoordinate } from "../../src/domain/models/GeoCoordinate.js";
import { NearbyPlace, PlaceCategoryGroup } from "../../src/domain/models/NearbyPlace.js";
import { PlaceReviewSummary } from "../../src/domain/models/PlaceReview.js";

const center = new GeoCoordinate(28.1, -15.43);

function candidate(id: string, latitudeOffset: number, group: PlaceCategoryGroup = "health"): NearbyPlaceCandidate {
  return {
    group,
    place: {
      details: {
        id,
        name: id,
        category: "Farmacia",
        coordinate: new GeoCoordinate(center.latitude + latitudeOffset, center.longitude),
        openingHours: null,
        accessibility: { entrance: "yes", toilets: "unknown" },
      },
      photoReference: null,
    },
  };
}

class FixedPlaces implements NearbyPlaceRepository {
  public lastQuery: NearbyPlaceQuery | null = null;

  public constructor(private readonly candidates: NearbyPlaceCandidate[]) {}

  public async findNearby(query: NearbyPlaceQuery): Promise<NearbyPlaceCandidate[]> {
    this.lastQuery = query;
    return this.candidates;
  }
}

function reviewsWith(summaries: Record<string, PlaceReviewSummary>): PlaceReviewRepository {
  return {
    summarizeMany: async (placeIds: readonly string[]): Promise<Map<string, PlaceReviewSummary>> =>
      new Map(placeIds.flatMap((id: string): [string, PlaceReviewSummary][] =>
        summaries[id] === undefined ? [] : [[id, summaries[id]]])),
  } as unknown as PlaceReviewRepository;
}

describe("nearby places list", (): void => {
  it("lists places inside the radius nearest first, with their rating", async (): Promise<void> => {
    const repository = new FixedPlaces([
      candidate("node-far", 0.005),
      candidate("node-near", 0.001),
      candidate("node-outside", 0.02),
    ]);
    const service = new ListNearbyPlacesService(
      repository,
      reviewsWith({ "node-near": { reviewCount: 2, averageRating: 4.5 } }),
    );

    const places = await service.execute({ center, group: "health" });

    expect(places.map((place: NearbyPlace): string => place.placeId)).toEqual(["node-near", "node-far"]);
    expect(places[0]?.distanceMeters).toBe(111);
    expect(places[0]?.reviewSummary).toEqual({ reviewCount: 2, averageRating: 4.5 });
    expect(places[1]?.reviewSummary).toEqual({ reviewCount: 0, averageRating: null });
    expect(places[0]?.wheelchair).toBe("yes");
  });

  it("never searches beyond the maximum radius", async (): Promise<void> => {
    const repository = new FixedPlaces([]);
    await new ListNearbyPlacesService(repository, reviewsWith({})).execute({
      center,
      group: null,
      radiusMeters: 50_000,
    });

    expect(repository.lastQuery?.radiusMeters).toBe(3_000);
    expect(repository.lastQuery?.group).toBeNull();
  });
});

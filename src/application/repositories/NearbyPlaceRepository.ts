import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import { PlaceCategoryGroup } from "../../domain/models/NearbyPlace.js";
import { FoundPlace } from "./PlaceDetailsRepository.js";

export interface NearbyPlaceQuery {
  readonly center: GeoCoordinate;
  readonly radiusMeters: number;
  readonly group: PlaceCategoryGroup | null;
}

export interface NearbyPlaceCandidate {
  readonly place: FoundPlace;
  readonly group: PlaceCategoryGroup;
}

export interface NearbyPlaceRepository {
  findNearby(query: NearbyPlaceQuery): Promise<NearbyPlaceCandidate[]>;
}

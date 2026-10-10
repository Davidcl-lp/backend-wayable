import { PlaceDetails } from "../../domain/models/PlaceDetails.js";

export interface PlacePhotoReference {
  readonly commonsFileName?: string;
  readonly wikidataItemId?: string;
}

export interface FoundPlace {
  readonly details: Omit<PlaceDetails, "photo">;
  readonly photoReference: PlacePhotoReference | null;
}

export interface PlaceDetailsRepository {
  findById(placeId: string): Promise<FoundPlace | null>;
}

export interface PlacePhotoProvider {
  findPhoto(reference: PlacePhotoReference): Promise<PlaceDetails["photo"]>;
}

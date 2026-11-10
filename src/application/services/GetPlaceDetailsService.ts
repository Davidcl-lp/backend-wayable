import { PlaceNotFoundError } from "../errors/PlaceErrors.js";
import {
  PlaceDetailsRepository,
  PlacePhotoProvider,
} from "../repositories/PlaceDetailsRepository.js";
import { PlaceDetails, PlacePhoto } from "../../domain/models/PlaceDetails.js";

export class GetPlaceDetailsService {
  public constructor(
    private readonly placeDetailsRepository: PlaceDetailsRepository,
    private readonly photoProvider: PlacePhotoProvider,
  ) {}

  public async execute(placeId: string): Promise<PlaceDetails> {
    const found = await this.placeDetailsRepository.findById(placeId);
    if (found === null) {
      throw new PlaceNotFoundError();
    }

    const photo = found.photoReference === null
      ? null
      : await this.photoProvider
        .findPhoto(found.photoReference)
        .catch((error: unknown): PlacePhoto | null => {
          console.error("Place photo lookup failed", error);
          return null;
        });

    return { ...found.details, photo };
  }
}

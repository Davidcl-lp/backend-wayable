import {
  PlacePhotoProvider,
  PlacePhotoReference,
} from "../../application/repositories/PlaceDetailsRepository.js";
import { PlacePhoto } from "../../domain/models/PlaceDetails.js";

interface CacheEntry {
  readonly photo: PlacePhoto | null;
  readonly expiresAt: number;
}

export class CachedPlacePhotoProvider implements PlacePhotoProvider {
  private readonly entries = new Map<string, CacheEntry>();

  public constructor(
    private readonly source: PlacePhotoProvider,
    private readonly timeToLiveMilliseconds: number,
    private readonly maximumEntries: number,
    private readonly now: () => number = (): number => Date.now(),
  ) {}

  public async findPhoto(reference: PlacePhotoReference): Promise<PlacePhoto | null> {
    const key = `${reference.commonsFileName ?? ""}|${reference.wikidataItemId ?? ""}`;
    const cached = this.entries.get(key);
    if (cached !== undefined && cached.expiresAt > this.now()) {
      return cached.photo;
    }

    const photo = await this.source.findPhoto(reference);
    this.entries.delete(key);
    if (this.entries.size >= this.maximumEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) this.entries.delete(oldestKey);
    }
    this.entries.set(key, { photo, expiresAt: this.now() + this.timeToLiveMilliseconds });
    return photo;
  }
}

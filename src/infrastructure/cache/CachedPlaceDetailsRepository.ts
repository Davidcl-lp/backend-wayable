import {
  FoundPlace,
  PlaceDetailsRepository,
} from "../../application/repositories/PlaceDetailsRepository.js";

interface CacheEntry {
  readonly place: FoundPlace | null;
  readonly expiresAt: number;
}

export class CachedPlaceDetailsRepository implements PlaceDetailsRepository {
  private readonly entries = new Map<string, CacheEntry>();

  public constructor(
    private readonly source: PlaceDetailsRepository,
    private readonly timeToLiveMilliseconds: number,
    private readonly maximumEntries: number,
    private readonly now: () => number = (): number => Date.now(),
  ) {}

  public async findById(placeId: string): Promise<FoundPlace | null> {
    const cached = this.entries.get(placeId);
    if (cached !== undefined && cached.expiresAt > this.now()) {
      return cached.place;
    }

    const place = await this.source.findById(placeId);
    this.entries.delete(placeId);
    if (this.entries.size >= this.maximumEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) this.entries.delete(oldestKey);
    }
    this.entries.set(placeId, { place, expiresAt: this.now() + this.timeToLiveMilliseconds });
    return place;
  }
}

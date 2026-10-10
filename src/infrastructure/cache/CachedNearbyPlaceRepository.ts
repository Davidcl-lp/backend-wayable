import {
  NearbyPlaceCandidate,
  NearbyPlaceQuery,
  NearbyPlaceRepository,
} from "../../application/repositories/NearbyPlaceRepository.js";

interface CacheEntry {
  readonly candidates: NearbyPlaceCandidate[];
  readonly expiresAt: number;
}

export class CachedNearbyPlaceRepository implements NearbyPlaceRepository {
  private readonly entries = new Map<string, CacheEntry>();

  public constructor(
    private readonly source: NearbyPlaceRepository,
    private readonly timeToLiveMilliseconds: number,
    private readonly maximumEntries: number,
    private readonly now: () => number = (): number => Date.now(),
  ) {}

  public async findNearby(query: NearbyPlaceQuery): Promise<NearbyPlaceCandidate[]> {
    const latitude = Math.round(query.center.latitude * 1_000) / 1_000;
    const longitude = Math.round(query.center.longitude * 1_000) / 1_000;
    const key = `${latitude},${longitude},${query.radiusMeters},${query.group ?? "all"}`;
    const cached = this.entries.get(key);
    if (cached !== undefined && cached.expiresAt > this.now()) return cached.candidates;

    const candidates = await this.source.findNearby({ ...query, radiusMeters: query.radiusMeters + 100 });
    this.entries.delete(key);
    if (this.entries.size >= this.maximumEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) this.entries.delete(oldestKey);
    }
    this.entries.set(key, { candidates, expiresAt: this.now() + this.timeToLiveMilliseconds });
    return candidates;
  }
}

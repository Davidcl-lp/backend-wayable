import { z } from "zod";
import { PlaceDetailsUnavailableError } from "../../application/errors/PlaceErrors.js";
import {
  NearbyPlaceCandidate,
  NearbyPlaceQuery,
  NearbyPlaceRepository,
} from "../../application/repositories/NearbyPlaceRepository.js";
import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import { PlaceCategoryGroup, placeCategoryGroups } from "../../domain/models/NearbyPlace.js";
import { OpenStreetMapPlaceMapper, OpenStreetMapTags } from "./OpenStreetMapPlaceMapper.js";

interface TagRule {
  readonly key: string;
  readonly values: readonly string[] | null;
  readonly requiresName: boolean;
}

const groupRules: Readonly<Record<PlaceCategoryGroup, readonly TagRule[]>> = {
  food: [
    { key: "amenity", values: ["restaurant", "cafe", "bar", "pub", "fast_food", "ice_cream"], requiresName: true },
  ],
  health: [
    { key: "amenity", values: ["pharmacy", "hospital", "clinic", "doctors", "dentist"], requiresName: false },
    { key: "healthcare", values: ["centre", "hospital", "clinic", "pharmacy", "doctor", "dentist"], requiresName: false },
  ],
  shopping: [
    { key: "shop", values: null, requiresName: true },
  ],
  culture: [
    { key: "tourism", values: ["museum", "gallery", "attraction"], requiresName: true },
    { key: "amenity", values: ["theatre", "cinema", "library", "arts_centre"], requiresName: false },
  ],
  leisure: [
    { key: "leisure", values: ["park", "sports_centre", "swimming_pool", "playground", "stadium"], requiresName: false },
    { key: "natural", values: ["beach"], requiresName: true },
    { key: "tourism", values: ["viewpoint"], requiresName: false },
  ],
  services: [
    {
      key: "amenity",
      values: ["bank", "post_office", "townhall", "police", "community_centre", "social_facility", "courthouse"],
      requiresName: false,
    },
    { key: "office", values: ["government"], requiresName: false },
  ],
  lodging: [
    { key: "tourism", values: ["hotel", "hostel", "apartment", "guest_house"], requiresName: true },
  ],
  toilets: [
    { key: "amenity", values: ["toilets"], requiresName: false },
  ],
};

const elementSchema = z.object({
  type: z.enum(["node", "way", "relation"]),
  id: z.number(),
  lat: z.number().optional(),
  lon: z.number().optional(),
  center: z.object({ lat: z.number(), lon: z.number() }).optional(),
  tags: z.record(z.string(), z.string()).default({}),
});
const responseSchema = z.object({ elements: z.array(elementSchema) });

export class OverpassNearbyPlaceRepository implements NearbyPlaceRepository {
  public constructor(
    private readonly overpassApiUrl: string,
    private readonly mapper: OpenStreetMapPlaceMapper,
  ) {}

  public async findNearby(query: NearbyPlaceQuery): Promise<NearbyPlaceCandidate[]> {
    const groups = query.group === null ? placeCategoryGroups : [query.group];
    const around = `(around:${Math.round(query.radiusMeters)},${query.center.latitude},${query.center.longitude})`;
    const statements = groups
      .flatMap((group: PlaceCategoryGroup): readonly TagRule[] => groupRules[group])
      .map((rule: TagRule): string => `nwr${this.tagFilter(rule)}${around};`)
      .join("");
    const overpassQuery = `[out:json][timeout:15];(${statements});out tags center 500;`;

    let body: unknown;
    try {
      const response = await fetch(this.overpassApiUrl, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        },
        body: new URLSearchParams({ data: overpassQuery }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new Error(`Overpass responded with HTTP ${response.status}.`);
      body = await response.json();
    } catch (error: unknown) {
      throw new PlaceDetailsUnavailableError({ cause: error });
    }

    return responseSchema.parse(body).elements.flatMap((element): NearbyPlaceCandidate[] => {
      const latitude = element.center?.lat ?? element.lat;
      const longitude = element.center?.lon ?? element.lon;
      const group = this.groupOf(element.tags, groups);
      if (latitude === undefined || longitude === undefined || group === null) return [];
      return [{
        group,
        place: this.mapper.toFoundPlace(
          `${element.type}-${element.id}`,
          new GeoCoordinate(latitude, longitude),
          element.tags,
        ),
      }];
    });
  }

  private tagFilter(rule: TagRule): string {
    const value = rule.values === null ? `["${rule.key}"]` : `["${rule.key}"~"^(${rule.values.join("|")})$"]`;
    return rule.requiresName ? `${value}["name"]` : value;
  }

  private groupOf(tags: OpenStreetMapTags, groups: readonly PlaceCategoryGroup[]): PlaceCategoryGroup | null {
    for (const group of groups) {
      const matches = groupRules[group].some((rule: TagRule): boolean => {
        const value = tags[rule.key];
        if (value === undefined) return false;
        if (rule.requiresName && tags["name"] === undefined) return false;
        return rule.values === null || rule.values.includes(value);
      });
      if (matches) return group;
    }
    return null;
  }
}

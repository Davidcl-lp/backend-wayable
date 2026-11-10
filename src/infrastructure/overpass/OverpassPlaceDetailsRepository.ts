import { z } from "zod";
import { PlaceDetailsUnavailableError } from "../../application/errors/PlaceErrors.js";
import {
  FoundPlace,
  PlaceDetailsRepository,
} from "../../application/repositories/PlaceDetailsRepository.js";
import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import { OpenStreetMapPlaceMapper } from "./OpenStreetMapPlaceMapper.js";

const placeIdPattern = /^(node|way|relation)-(\d{1,15})$/;

const placeElementSchema = z.object({
  lat: z.number().optional(),
  lon: z.number().optional(),
  center: z.object({ lat: z.number(), lon: z.number() }).optional(),
  tags: z.record(z.string(), z.string()).default({}),
});
const placeResponseSchema = z.object({ elements: z.array(placeElementSchema) });

export class OverpassPlaceDetailsRepository implements PlaceDetailsRepository {
  public constructor(
    private readonly overpassApiUrl: string,
    private readonly mapper: OpenStreetMapPlaceMapper,
  ) {}

  public async findById(placeId: string): Promise<FoundPlace | null> {
    const match = placeIdPattern.exec(placeId);
    if (match === null) {
      return null;
    }

    const [, elementType, elementId] = match;
    const query = `[out:json][timeout:10];${elementType}(${elementId});out tags center 1;`;
    let responseBody: unknown;
    try {
      const response = await fetch(this.overpassApiUrl, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        throw new Error(`Overpass responded with HTTP ${response.status}.`);
      }
      responseBody = await response.json();
    } catch (error: unknown) {
      throw new PlaceDetailsUnavailableError({ cause: error });
    }

    const element = placeResponseSchema.parse(responseBody).elements[0];
    const latitude = element?.center?.lat ?? element?.lat;
    const longitude = element?.center?.lon ?? element?.lon;
    if (element === undefined || latitude === undefined || longitude === undefined) {
      return null;
    }

    return this.mapper.toFoundPlace(placeId, new GeoCoordinate(latitude, longitude), element.tags);
  }
}

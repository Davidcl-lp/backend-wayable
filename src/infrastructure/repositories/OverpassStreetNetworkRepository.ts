import { StreetNetworkUnavailableError } from "../../application/errors/StreetNetworkUnavailableError.js";
import { StreetNetworkRepository } from "../../application/repositories/StreetNetworkRepository.js";
import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import { StreetGraph } from "../../domain/models/StreetGraph.js";
import { OverpassStreetGraphMapper } from "../overpass/OverpassStreetGraphMapper.js";
import { overpassResponseSchema } from "../overpass/OverpassResponse.js";

export class OverpassStreetNetworkRepository
  implements StreetNetworkRepository
{
  public constructor(
    private readonly overpassApiUrl: string,
    private readonly searchRadiusKilometers: number,
    private readonly graphMapper: OverpassStreetGraphMapper,
  ) {}

  public async getStreetGraph(
    origin: GeoCoordinate,
    destination: GeoCoordinate,
  ): Promise<StreetGraph> {
    const query = this.buildStreetNetworkQuery(origin, destination);
    try {
      const response = await fetch(this.overpassApiUrl, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(30_000),
      });

      if (!response.ok) {
        throw new Error(`Overpass responded with HTTP ${response.status}.`);
      }

      const responseBody: unknown = await response.json();
      const overpassResponse = overpassResponseSchema.parse(responseBody);

      return this.graphMapper.toStreetGraph(overpassResponse);
    } catch (error: unknown) {
      throw new StreetNetworkUnavailableError(
        "The street network could not be retrieved from Overpass.",
        { cause: error },
      );
    }
  }

  private buildStreetNetworkQuery(
    origin: GeoCoordinate,
    destination: GeoCoordinate,
  ): string {
    const latitudeOffset = this.searchRadiusKilometers / 111;
    const averageLatitude = (origin.latitude + destination.latitude) / 2;
    const longitudeOffset =
      this.searchRadiusKilometers /
      (111 * Math.cos((averageLatitude * Math.PI) / 180));
    const south =
      Math.min(origin.latitude, destination.latitude) - latitudeOffset;
    const north =
      Math.max(origin.latitude, destination.latitude) + latitudeOffset;
    const west =
      Math.min(origin.longitude, destination.longitude) - longitudeOffset;
    const east =
      Math.max(origin.longitude, destination.longitude) + longitudeOffset;

    return `[out:json][timeout:25][maxsize:67108864];
way["highway"]["highway"!~"motorway|motorway_link|raceway|construction|proposed"](${south},${west},${north},${east})->.pedestrianWays;
(
  .pedestrianWays;
  node(w.pedestrianWays)["highway"="crossing"];
  node(w.pedestrianWays)["highway"="elevator"];
  node(w.pedestrianWays)["barrier"];
  node(w.pedestrianWays)["entrance"];
);
out body geom qt;`;
  }
}

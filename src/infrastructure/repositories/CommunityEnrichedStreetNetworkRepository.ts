import { CommunityRepository, GeographicBounds } from "../../application/repositories/CommunityRepository.js";
import { StreetNetworkRepository } from "../../application/repositories/StreetNetworkRepository.js";
import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import { StreetGraph } from "../../domain/models/StreetGraph.js";
import { CommunityObstacleGraphAdapter } from "../community/CommunityObstacleGraphAdapter.js";

export class CommunityEnrichedStreetNetworkRepository
  implements StreetNetworkRepository
{
  public constructor(
    private readonly sourceRepository: StreetNetworkRepository,
    private readonly communityRepository: CommunityRepository,
    private readonly graphAdapter: CommunityObstacleGraphAdapter,
    private readonly searchPaddingKilometers: number,
  ) {}

  public async getStreetGraph(
    origin: GeoCoordinate,
    destination: GeoCoordinate,
  ): Promise<StreetGraph> {
    const [graph, obstacles] = await Promise.all([
      this.sourceRepository.getStreetGraph(origin, destination),
      this.communityRepository.findActiveObstaclesWithin(
        this.createBounds(origin, destination),
      ),
    ]);
    return this.graphAdapter.enrich(graph, obstacles);
  }

  private createBounds(
    origin: GeoCoordinate,
    destination: GeoCoordinate,
  ): GeographicBounds {
    const latitudeOffset = this.searchPaddingKilometers / 111;
    const averageLatitude = (origin.latitude + destination.latitude) / 2;
    const longitudeOffset =
      this.searchPaddingKilometers /
      (111 * Math.max(0.1, Math.cos((averageLatitude * Math.PI) / 180)));
    return {
      south: Math.min(origin.latitude, destination.latitude) - latitudeOffset,
      west: Math.min(origin.longitude, destination.longitude) - longitudeOffset,
      north: Math.max(origin.latitude, destination.latitude) + latitudeOffset,
      east: Math.max(origin.longitude, destination.longitude) + longitudeOffset,
    };
  }
}

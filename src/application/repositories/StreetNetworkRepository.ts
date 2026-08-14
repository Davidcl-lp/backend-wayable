import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import { StreetGraph } from "../../domain/models/StreetGraph.js";

export interface StreetNetworkRepository {
  getStreetGraph(
    origin: GeoCoordinate,
    destination: GeoCoordinate,
  ): Promise<StreetGraph>;
}

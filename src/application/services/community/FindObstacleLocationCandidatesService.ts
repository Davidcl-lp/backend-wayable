import { StreetNetworkRepository } from "../../repositories/StreetNetworkRepository.js";
import { GeoCoordinate } from "../../../domain/models/GeoCoordinate.js";
import { StreetNode } from "../../../domain/models/StreetNode.js";
import { StreetSegment } from "../../../domain/models/StreetSegment.js";

export interface ObstacleLocationCandidate {
  readonly osmWayId: string;
  readonly segmentStartNodeId: string;
  readonly segmentEndNodeId: string;
  readonly snappedCoordinate: GeoCoordinate;
  readonly distanceMeters: number;
  readonly pathName?: string;
}

export class FindObstacleLocationCandidatesService {
  public constructor(private readonly streetNetworkRepository: StreetNetworkRepository) {}

  public async execute(
    coordinate: GeoCoordinate,
  ): Promise<readonly ObstacleLocationCandidate[]> {
    const graph = await this.streetNetworkRepository.getStreetGraph(coordinate, coordinate);
    const candidates: ObstacleLocationCandidate[] = [];
    const seenSegments = new Set<string>();

    for (const startNode of graph.nodes) {
      for (const segment of startNode.outgoingSegments) {
        const endNode = graph.findNodeById(segment.destinationNodeId);
        if (endNode === undefined) continue;
        const segmentKey = this.createUndirectedSegmentKey(startNode, endNode, segment);
        if (seenSegments.has(segmentKey)) continue;
        seenSegments.add(segmentKey);
        const snappedCoordinate = this.projectOntoSegment(
          coordinate,
          startNode.coordinate,
          endNode.coordinate,
        );
        const distanceMeters = coordinate.distanceTo(snappedCoordinate);
        if (distanceMeters > 40) continue;
        candidates.push({
          osmWayId: segment.sourceReference,
          segmentStartNodeId: startNode.id,
          segmentEndNodeId: endNode.id,
          snappedCoordinate,
          distanceMeters,
          ...(segment.accessibility.name === undefined
            ? {}
            : { pathName: segment.accessibility.name }),
        });
      }
    }

    return candidates
      .sort((first, second): number => first.distanceMeters - second.distanceMeters)
      .slice(0, 5);
  }

  private createUndirectedSegmentKey(
    startNode: StreetNode,
    endNode: StreetNode,
    segment: StreetSegment,
  ): string {
    return [segment.sourceReference, startNode.id, endNode.id].sort().join(":");
  }

  private projectOntoSegment(
    point: GeoCoordinate,
    start: GeoCoordinate,
    end: GeoCoordinate,
  ): GeoCoordinate {
    const latitudeScale = 111_320;
    const longitudeScale =
      latitudeScale * Math.cos((point.latitude * Math.PI) / 180);
    const endX = (end.longitude - start.longitude) * longitudeScale;
    const endY = (end.latitude - start.latitude) * latitudeScale;
    const pointX = (point.longitude - start.longitude) * longitudeScale;
    const pointY = (point.latitude - start.latitude) * latitudeScale;
    const lengthSquared = endX ** 2 + endY ** 2;
    const ratio =
      lengthSquared === 0
        ? 0
        : Math.min(1, Math.max(0, (pointX * endX + pointY * endY) / lengthSquared));
    return new GeoCoordinate(
      start.latitude + (end.latitude - start.latitude) * ratio,
      start.longitude + (end.longitude - start.longitude) * ratio,
    );
  }
}

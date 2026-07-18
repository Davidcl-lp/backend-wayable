import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import { StreetGraph } from "../../domain/models/StreetGraph.js";
import { StreetNode } from "../../domain/models/StreetNode.js";
import { StreetSegment } from "../../domain/models/StreetSegment.js";
import {
  OverpassResponse,
  OverpassWay,
  parseOverpassWay,
} from "./OverpassResponse.js";

export class OverpassStreetGraphMapper {
  public toStreetGraph(response: OverpassResponse): StreetGraph {
    const nodesById = new Map<string, StreetNode>();

    for (const element of response.elements) {
      const way = parseOverpassWay(element);
      if (way === undefined) continue;
      this.addMissingNodes(way, nodesById);
      this.connectAdjacentNodes(way, nodesById);
    }

    return new StreetGraph(nodesById.values());
  }

  private addMissingNodes(
    way: OverpassWay,
    nodesById: Map<string, StreetNode>,
  ): void {
    way.nodes.forEach((nodeId: number, index: number): void => {
      const geometry = way.geometry[index];
      const normalizedNodeId = String(nodeId);
      if (geometry === undefined || nodesById.has(normalizedNodeId)) return;
      nodesById.set(
        normalizedNodeId,
        new StreetNode(
          normalizedNodeId,
          new GeoCoordinate(geometry.lat, geometry.lon),
        ),
      );
    });
  }

  private connectAdjacentNodes(
    way: OverpassWay,
    nodesById: ReadonlyMap<string, StreetNode>,
  ): void {
    for (let index = 0; index < way.nodes.length - 1; index += 1) {
      const originNodeId = way.nodes[index];
      const destinationNodeId = way.nodes[index + 1];
      if (originNodeId === undefined || destinationNodeId === undefined) continue;

      const originNode = nodesById.get(String(originNodeId));
      const destinationNode = nodesById.get(String(destinationNodeId));
      if (originNode === undefined || destinationNode === undefined) continue;

      const distanceMeters = originNode.coordinate.distanceTo(
        destinationNode.coordinate,
      );
      originNode.addOutgoingSegment(
        new StreetSegment(destinationNode.id, distanceMeters, String(way.id)),
      );
      destinationNode.addOutgoingSegment(
        new StreetSegment(originNode.id, distanceMeters, String(way.id)),
      );
    }
  }
}

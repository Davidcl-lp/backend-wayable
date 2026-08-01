import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import { StreetGraph } from "../../domain/models/StreetGraph.js";
import { StreetNode } from "../../domain/models/StreetNode.js";
import { StreetSegment } from "../../domain/models/StreetSegment.js";
import { OpenStreetMapAccessibilityAdapter } from "./OpenStreetMapAccessibilityAdapter.js";
import {
  OverpassNode,
  OverpassResponse,
  OverpassWay,
  parseOverpassNode,
  parseOverpassWay,
} from "./OverpassResponse.js";

export class OverpassStreetGraphMapper {
  public constructor(
    private readonly accessibilityAdapter: OpenStreetMapAccessibilityAdapter,
  ) {}

  public toStreetGraph(response: OverpassResponse): StreetGraph {
    const nodesById = new Map<string, StreetNode>();
    const taggedNodesById = this.collectTaggedNodes(response);

    for (const element of response.elements) {
      const way = parseOverpassWay(element);
      if (way === undefined) continue;
      this.addMissingNodes(way, taggedNodesById, nodesById);
      this.connectAdjacentNodes(way, nodesById);
    }

    return new StreetGraph(nodesById.values());
  }

  private collectTaggedNodes(
    response: OverpassResponse,
  ): ReadonlyMap<number, OverpassNode> {
    const nodes = new Map<number, OverpassNode>();
    for (const element of response.elements) {
      const node = parseOverpassNode(element);
      if (node !== undefined) nodes.set(node.id, node);
    }
    return nodes;
  }

  private addMissingNodes(
    way: OverpassWay,
    taggedNodesById: ReadonlyMap<number, OverpassNode>,
    nodesById: Map<string, StreetNode>,
  ): void {
    way.nodes.forEach((nodeId: number, index: number): void => {
      const geometry = way.geometry[index];
      const normalizedNodeId = String(nodeId);
      if (geometry === undefined || nodesById.has(normalizedNodeId)) return;
      const taggedNode = taggedNodesById.get(nodeId);
      nodesById.set(
        normalizedNodeId,
        new StreetNode(
          normalizedNodeId,
          new GeoCoordinate(geometry.lat, geometry.lon),
          this.accessibilityAdapter.adaptNode(taggedNode?.tags ?? {}),
        ),
      );
    });
  }

  private connectAdjacentNodes(
    way: OverpassWay,
    nodesById: ReadonlyMap<string, StreetNode>,
  ): void {
    const tags = way.tags ?? {};
    const footDirection = this.accessibilityAdapter.getFootDirection(tags);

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
      if (footDirection !== "reverse") {
        originNode.addOutgoingSegment(
          new StreetSegment(
            destinationNode.id,
            distanceMeters,
            String(way.id),
            this.accessibilityAdapter.adaptWay(tags, "forward"),
          ),
        );
      }
      if (footDirection !== "forward") {
        destinationNode.addOutgoingSegment(
          new StreetSegment(
            originNode.id,
            distanceMeters,
            String(way.id),
            this.accessibilityAdapter.adaptWay(tags, "reverse"),
          ),
        );
      }
    }
  }
}

import { GeoCoordinate } from "./GeoCoordinate.js";
import { StreetNode } from "./StreetNode.js";

export class StreetGraph {
  private readonly nodesById: ReadonlyMap<string, StreetNode>;

  public constructor(nodes: Iterable<StreetNode>) {
    this.nodesById = new Map(
      Array.from(nodes, (node: StreetNode): readonly [string, StreetNode] => [
        node.id,
        node,
      ]),
    );
  }

  public get nodes(): readonly StreetNode[] {
    return Array.from(this.nodesById.values());
  }

  public findNodeById(nodeId: string): StreetNode | undefined {
    return this.nodesById.get(nodeId);
  }

  public findClosestNode(coordinate: GeoCoordinate): StreetNode | undefined {
    let closestNode: StreetNode | undefined;
    let shortestDistance = Number.POSITIVE_INFINITY;

    for (const node of this.nodesById.values()) {
      const distance = coordinate.distanceTo(node.coordinate);

      if (distance < shortestDistance) {
        closestNode = node;
        shortestDistance = distance;
      }
    }

    return closestNode;
  }
}

import { StreetNode } from "./StreetNode.js";
import { StreetSegment } from "./StreetSegment.js";

export interface AccessibleRouteData {
  readonly nodes: readonly StreetNode[];
  readonly segments: readonly StreetSegment[];
  readonly totalCost: number;
}

export class AccessibleRoute {
  public readonly nodes: readonly StreetNode[];
  public readonly segments: readonly StreetSegment[];
  public readonly totalCost: number;

  public constructor(data: AccessibleRouteData) {
    this.nodes = data.nodes;
    this.segments = data.segments;
    this.totalCost = data.totalCost;
  }

  public get distanceMeters(): number {
    return this.nodes.reduce(
      (distance: number, node: StreetNode, index: number): number => {
        const nextNode = this.nodes[index + 1];
        return nextNode === undefined
          ? distance
          : distance + node.coordinate.distanceTo(nextNode.coordinate);
      },
      0,
    );
  }
}

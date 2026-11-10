import { AccessibilityNeeds } from "./AccessibilityNeeds.js";
import { AccessibilityProfileType } from "./AccessibilityProfileType.js";
import { AccessibilityWarningCode } from "./AccessibilityWarning.js";
import { StreetNode } from "./StreetNode.js";
import { StreetSegment } from "./StreetSegment.js";

export interface AccessibleRouteData {
  readonly nodes: readonly StreetNode[];
  readonly segments: readonly StreetSegment[];
  readonly needs: AccessibilityNeeds;
  readonly totalCost: number;
  readonly dataCoverage: number;
  readonly segmentDataCoverage: readonly number[];
  readonly warningCodes: readonly AccessibilityWarningCode[];
  readonly communityObstacleIds: readonly string[];
}

export class AccessibleRoute {
  public readonly nodes: readonly StreetNode[];
  public readonly segments: readonly StreetSegment[];
  public readonly needs: AccessibilityNeeds;
  public readonly totalCost: number;
  public readonly dataCoverage: number;
  public readonly segmentDataCoverage: readonly number[];
  public readonly warningCodes: readonly AccessibilityWarningCode[];
  public readonly communityObstacleIds: readonly string[];

  public constructor(data: AccessibleRouteData) {
    this.nodes = data.nodes;
    this.segments = data.segments;
    this.needs = data.needs;
    this.totalCost = data.totalCost;
    this.dataCoverage = Math.min(1, Math.max(0, data.dataCoverage));
    this.segmentDataCoverage = data.segmentDataCoverage.map((coverage: number): number => Math.min(1, Math.max(0, coverage)));
    this.warningCodes = data.warningCodes;
    this.communityObstacleIds = data.communityObstacleIds;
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

  public get estimatedDurationSeconds(): number {
    const averageSpeedMetersPerSecond: Readonly<
      Record<AccessibilityProfileType, number>
    > = {
      wheelchair: 1,
      reduced_mobility: 0.9,
      visual_impairment: 1.05,
      hearing_impairment: 1.15,
      cognitive_disability: 1.1,
    };
    const speedMetersPerSecond = Math.min(
      ...this.needs.profiles.map(
        (profile: AccessibilityProfileType): number => averageSpeedMetersPerSecond[profile],
      ),
    );
    return Math.round(this.distanceMeters / speedMetersPerSecond);
  }
}

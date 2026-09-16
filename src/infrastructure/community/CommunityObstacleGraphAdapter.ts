import { AccessibilityProfileType, accessibilityProfileTypes } from "../../domain/models/AccessibilityProfileType.js";
import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import { NormalizedRouteImpact } from "../../domain/models/StreetAccessibility.js";
import { StreetGraph } from "../../domain/models/StreetGraph.js";
import { StreetNode } from "../../domain/models/StreetNode.js";
import { StreetSegment } from "../../domain/models/StreetSegment.js";
import { PhysicalObstacle } from "../../domain/models/PhysicalObstacle.js";

export class CommunityObstacleGraphAdapter {
  public enrich(
    graph: StreetGraph,
    obstacles: readonly PhysicalObstacle[],
  ): StreetGraph {
    const copiedNodes = new Map<string, StreetNode>();
    graph.nodes.forEach((node): void => {
      copiedNodes.set(
        node.id,
        new StreetNode(node.id, node.coordinate, node.accessibility),
      );
    });

    graph.nodes.forEach((sourceNode): void => {
      const copiedSource = copiedNodes.get(sourceNode.id);
      if (copiedSource === undefined) return;
      sourceNode.outgoingSegments.forEach((segment): void => {
        const destinationNode = graph.findNodeById(segment.destinationNodeId);
        if (destinationNode === undefined) return;
        const impacts = obstacles
          .filter((obstacle): boolean =>
            this.affectsSegment(obstacle, sourceNode, destinationNode, segment),
          )
          .map((obstacle): NormalizedRouteImpact => this.toRouteImpact(obstacle));
        copiedSource.addOutgoingSegment(
          new StreetSegment(
            segment.destinationNodeId,
            segment.distanceMeters,
            segment.sourceReference,
            {
              ...segment.accessibility,
              ...(impacts.length === 0
                ? {}
                : {
                    routeImpacts: [
                      ...(segment.accessibility.routeImpacts ?? []),
                      ...impacts,
                    ],
                  }),
            },
          ),
        );
      });
    });

    return new StreetGraph(copiedNodes.values());
  }

  private affectsSegment(
    obstacle: PhysicalObstacle,
    sourceNode: StreetNode,
    destinationNode: StreetNode,
    segment: StreetSegment,
  ): boolean {
    const data = obstacle.data;
    if (!obstacle.isActiveForRouting) return false;
    if (data.osmWayId !== undefined && data.osmWayId !== segment.sourceReference) {
      return false;
    }
    if (!this.matchesDirection(obstacle, sourceNode.id, destinationNode.id)) {
      return false;
    }
    return (
      this.distanceToSegment(
        data.snappedCoordinate,
        sourceNode.coordinate,
        destinationNode.coordinate,
      ) <= data.affectedRadiusMeters + 12
    );
  }

  private matchesDirection(
    obstacle: PhysicalObstacle,
    sourceNodeId: string,
    destinationNodeId: string,
  ): boolean {
    const data = obstacle.data;
    if (data.affectedDirection === "both") return true;
    if (data.segmentStartNodeId === undefined || data.segmentEndNodeId === undefined) {
      return true;
    }
    const isForward =
      sourceNodeId === data.segmentStartNodeId &&
      destinationNodeId === data.segmentEndNodeId;
    return data.affectedDirection === "forward" ? isForward : !isForward;
  }

  private toRouteImpact(obstacle: PhysicalObstacle): NormalizedRouteImpact {
    const data = obstacle.data;
    const isVerified = data.status === "verified";
    const penaltyMeters =
      data.status === "pending" ? 90 : data.status === "disputed" ? 45 : 180;
    const blockedProfiles = isVerified
      ? this.blockedProfilesFor(obstacle)
      : [];
    return {
      sourceId: data.id,
      penaltyMeters,
      blockedProfiles,
    };
  }

  private blockedProfilesFor(
    obstacle: PhysicalObstacle,
  ): readonly AccessibilityProfileType[] {
    const data = obstacle.data;
    if (data.blocksPassage && data.canBeBypassed !== true) {
      return accessibilityProfileTypes;
    }
    if (
      data.type === "narrow_passage" &&
      data.minimumClearWidthCentimeters !== undefined
    ) {
      if (data.minimumClearWidthCentimeters < 75) {
        return ["wheelchair", "reduced_mobility"];
      }
      if (data.minimumClearWidthCentimeters < 90) return ["wheelchair"];
    }
    if (
      data.type === "raised_kerb" &&
      (data.verticalBarrierHeightCentimeters ?? 0) > 3
    ) {
      return ["wheelchair"];
    }
    if (data.type === "unexpected_steps" && data.hasRamp !== true) {
      return ["wheelchair"];
    }
    return [];
  }

  private distanceToSegment(
    point: GeoCoordinate,
    start: GeoCoordinate,
    end: GeoCoordinate,
  ): number {
    const latitudeScale = 111_320;
    const longitudeScale = latitudeScale * Math.cos((point.latitude * Math.PI) / 180);
    const endX = (end.longitude - start.longitude) * longitudeScale;
    const endY = (end.latitude - start.latitude) * latitudeScale;
    const pointX = (point.longitude - start.longitude) * longitudeScale;
    const pointY = (point.latitude - start.latitude) * latitudeScale;
    const lengthSquared = endX ** 2 + endY ** 2;
    const ratio = lengthSquared === 0
      ? 0
      : Math.min(1, Math.max(0, (pointX * endX + pointY * endY) / lengthSquared));
    return Math.hypot(pointX - ratio * endX, pointY - ratio * endY);
  }
}

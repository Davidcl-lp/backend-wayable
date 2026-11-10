import { describe, expect, it } from "vitest";
import { AccessibilityNeeds } from "../../src/domain/models/AccessibilityNeeds.js";
import { GeoCoordinate } from "../../src/domain/models/GeoCoordinate.js";
import { PhysicalObstacle, PhysicalObstacleStatus } from "../../src/domain/models/PhysicalObstacle.js";
import { StreetGraph } from "../../src/domain/models/StreetGraph.js";
import { StreetNode } from "../../src/domain/models/StreetNode.js";
import { StreetSegment } from "../../src/domain/models/StreetSegment.js";
import { AccessibilityCostPolicyFactory } from "../../src/domain/services/accessibility/AccessibilityCostPolicyFactory.js";
import { AccessibleRouteFinder } from "../../src/domain/services/AccessibleRouteFinder.js";
import { CommunityObstacleGraphAdapter } from "../../src/infrastructure/community/CommunityObstacleGraphAdapter.js";

describe("CommunityObstacleGraphAdapter", (): void => {
  it("penalizes a pending obstacle without excluding the segment", (): void => {
    const { graph, origin, destination } = graphFixture();
    const enriched = new CommunityObstacleGraphAdapter().enrich(graph, [obstacle("pending", true)]);
    const route = new AccessibleRouteFinder().findRoute(
      enriched,
      enriched.findNodeById(origin.id)!,
      enriched.findNodeById(destination.id)!,
      new AccessibilityCostPolicyFactory().create(AccessibilityNeeds.of(["wheelchair"])),
    );
    expect(route?.warningCodes).toContain("community_obstacle_reported");
    expect(route?.communityObstacleIds).toContain("obstacle-1");
  });

  it("excludes a verified complete blockage", (): void => {
    const { graph, origin, destination } = graphFixture();
    const enriched = new CommunityObstacleGraphAdapter().enrich(graph, [obstacle("verified", true)]);
    const route = new AccessibleRouteFinder().findRoute(
      enriched,
      enriched.findNodeById(origin.id)!,
      enriched.findNodeById(destination.id)!,
      new AccessibilityCostPolicyFactory().create(AccessibilityNeeds.of(["wheelchair"])),
    );
    expect(route).toBeUndefined();
  });
});

function graphFixture(): { graph: StreetGraph; origin: StreetNode; destination: StreetNode } {
  const origin = new StreetNode("one", new GeoCoordinate(28, -15));
  const destination = new StreetNode("two", new GeoCoordinate(28.0001, -15));
  origin.addOutgoingSegment(new StreetSegment("two", 12, "way-1", {
    pathType: "footway", pedestrianAccess: "allowed", wheelchairAccess: "allowed",
    surface: "asphalt", smoothness: "good", sidewalkPresence: "separate",
    inclinePercent: 0, widthMeters: 1.5, isTunnel: false, isIndoor: false,
  }));
  return { graph: new StreetGraph([origin, destination]), origin, destination };
}

function obstacle(status: PhysicalObstacleStatus, blocksPassage: boolean): PhysicalObstacle {
  const date = new Date("2026-09-29T10:00:00Z");
  return new PhysicalObstacle({
    id: "obstacle-1", type: "blocked_passage", status,
    description: "A physical obstacle blocks the pavement.",
    reportedCoordinate: new GeoCoordinate(28.00005, -15),
    snappedCoordinate: new GeoCoordinate(28.00005, -15), snapDistanceMeters: 0,
    osmWayId: "way-1", segmentStartNodeId: "one", segmentEndNodeId: "two",
    affectedSide: "whole_width", affectedDirection: "both", affectedRadiusMeters: 3,
    blocksPassage, canBeBypassed: false, permanence: "permanent", observedAt: date,
    confidence: status === "verified" ? 0.8 : 0.5, authorWeightAtCreation: 1,
    authorId: "author", authorDisplayName: "Author", revision: 1,
    evidenceImageUrls: [], createdAt: date, updatedAt: date,
  });
}

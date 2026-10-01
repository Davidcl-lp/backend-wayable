import { describe, expect, it } from "vitest";
import { AccessibilityNeeds } from "../../src/domain/models/AccessibilityNeeds.js";
import { GeoCoordinate } from "../../src/domain/models/GeoCoordinate.js";
import { StreetGraph } from "../../src/domain/models/StreetGraph.js";
import { StreetNode } from "../../src/domain/models/StreetNode.js";
import { StreetSegmentAccessibility } from "../../src/domain/models/StreetAccessibility.js";
import { StreetSegment } from "../../src/domain/models/StreetSegment.js";
import { AccessibilityCostPolicyFactory } from "../../src/domain/services/accessibility/AccessibilityCostPolicyFactory.js";
import { AccessibleRouteFinder } from "../../src/domain/services/AccessibleRouteFinder.js";

describe("AccessibleRouteFinder", (): void => {
  it("chooses a longer wheelchair route when the short route contains steps", (): void => {
    const origin = node("origin", 28, -15);
    const steps = node("steps", 28.0001, -15);
    const accessible = node("accessible", 28, -15.0001);
    const destination = node("destination", 28.0002, -15);

    connect(origin, steps, 5, accessibility({ pathType: "steps" }));
    connect(steps, destination, 5);
    connect(origin, accessible, 20);
    connect(accessible, destination, 20);

    const route = new AccessibleRouteFinder().findRoute(
      new StreetGraph([origin, steps, accessible, destination]),
      origin,
      destination,
      new AccessibilityCostPolicyFactory().create(AccessibilityNeeds.of(["wheelchair"])),
    );

    expect(route?.nodes.map((currentNode): string => currentNode.id)).toEqual([
      "origin",
      "accessible",
      "destination",
    ]);
  });

  it("reports limited source-data coverage instead of assuming unknown values are safe", (): void => {
    const origin = node("origin", 28, -15);
    const destination = node("destination", 28.0001, -15);
    connect(
      origin,
      destination,
      10,
      accessibility({ surface: "unknown", smoothness: "unknown" }),
    );

    const route = new AccessibleRouteFinder().findRoute(
      new StreetGraph([origin, destination]),
      origin,
      destination,
      new AccessibilityCostPolicyFactory().create(AccessibilityNeeds.of(["wheelchair"])),
    );

    expect(route?.dataCoverage).toBeLessThan(1);
    expect(route?.warningCodes).toEqual(
      expect.arrayContaining(["unknown_surface", "unknown_smoothness"]),
    );
  });
});

describe("AccessibleRouteFinder segment coverage", (): void => {
  it("reports how much accessibility data each segment has", (): void => {
    const origin = node("cov-origin", 28, -15);
    const middle = node("cov-middle", 28.0001, -15);
    const destination = node("cov-destination", 28.0002, -15);
    connect(origin, middle, 11);
    const { inclinePercent: _incline, widthMeters: _width, ...withoutMeasures } = accessibility({
      surface: "unknown",
      smoothness: "unknown",
    });
    connect(middle, destination, 11, withoutMeasures);

    const route = new AccessibleRouteFinder().findRoute(
      new StreetGraph([origin, middle, destination]),
      origin,
      destination,
      new AccessibilityCostPolicyFactory().create(AccessibilityNeeds.of(["wheelchair"])),
    );

    expect(route?.segmentDataCoverage).toHaveLength(2);
    const [known, unknown] = route?.segmentDataCoverage ?? [];
    expect(known).toBe(1);
    expect(unknown).toBeLessThan(0.5);
  });
});

function node(id: string, latitude: number, longitude: number): StreetNode {
  return new StreetNode(id, new GeoCoordinate(latitude, longitude));
}

function accessibility(
  overrides: Partial<StreetSegmentAccessibility> = {},
): StreetSegmentAccessibility {
  return {
    pathType: "footway",
    pedestrianAccess: "allowed",
    wheelchairAccess: "allowed",
    surface: "asphalt",
    smoothness: "good",
    sidewalkPresence: "separate",
    inclinePercent: 0,
    widthMeters: 1.5,
    isLit: true,
    isTunnel: false,
    isIndoor: false,
    name: "Test path",
    ...overrides,
  };
}

function connect(
  origin: StreetNode,
  destination: StreetNode,
  distanceMeters: number,
  attributes: StreetSegmentAccessibility = accessibility(),
): void {
  origin.addOutgoingSegment(
    new StreetSegment(destination.id, distanceMeters, "test-way", attributes),
  );
}

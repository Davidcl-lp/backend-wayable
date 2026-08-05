import { describe, expect, it } from "vitest";
import { GeoCoordinate } from "../../src/domain/models/GeoCoordinate.js";
import { StreetGraph } from "../../src/domain/models/StreetGraph.js";
import { StreetNode } from "../../src/domain/models/StreetNode.js";
import { StreetSegmentAccessibility } from "../../src/domain/models/StreetAccessibility.js";
import { StreetSegment } from "../../src/domain/models/StreetSegment.js";
import { AccessibilityCostPolicyFactory } from "../../src/domain/services/accessibility/AccessibilityCostPolicyFactory.js";
import { AccessibleRouteFinder } from "../../src/domain/services/AccessibleRouteFinder.js";

const hearingPolicy = new AccessibilityCostPolicyFactory().create("hearing_impairment");

describe("AccessibleRouteFinder", (): void => {
  it("chooses the shorter of two routes", (): void => {
    const origin = node("origin", 28, -15);
    const short = node("short", 28.0001, -15);
    const long = node("long", 28, -15.0001);
    const destination = node("destination", 28.0002, -15);

    connect(origin, short, 5);
    connect(short, destination, 5);
    connect(origin, long, 20);
    connect(long, destination, 20);

    const route = new AccessibleRouteFinder().findRoute(
      new StreetGraph([origin, short, long, destination]),
      origin,
      destination,
      hearingPolicy,
    );

    expect(route?.nodes.map((currentNode): string => currentNode.id)).toEqual([
      "origin",
      "short",
      "destination",
    ]);
    expect(route?.totalCost).toBe(10);
  });

  it("returns only the origin when origin and destination are the same node", (): void => {
    const origin = node("origin", 28, -15);

    const route = new AccessibleRouteFinder().findRoute(
      new StreetGraph([origin]),
      origin,
      origin,
      hearingPolicy,
    );

    expect(route?.nodes.map((currentNode): string => currentNode.id)).toEqual(["origin"]);
    expect(route?.distanceMeters).toBe(0);
  });

  it("returns no route when the destination cannot be reached", (): void => {
    const origin = node("origin", 28, -15);
    const middle = node("middle", 28.0001, -15);
    const destination = node("destination", 28.0002, -15);
    connect(origin, middle, 10);

    const route = new AccessibleRouteFinder().findRoute(
      new StreetGraph([origin, middle, destination]),
      origin,
      destination,
      hearingPolicy,
    );

    expect(route).toBeUndefined();
  });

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
      new AccessibilityCostPolicyFactory().create("wheelchair"),
    );

    expect(route?.nodes.map((currentNode): string => currentNode.id)).toEqual([
      "origin",
      "accessible",
      "destination",
    ]);
    expect(route?.profile).toBe("wheelchair");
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
      new AccessibilityCostPolicyFactory().create("wheelchair"),
    );

    expect(route?.dataCoverage).toBeLessThan(1);
    expect(route?.warningCodes).toEqual(
      expect.arrayContaining(["unknown_surface", "unknown_smoothness"]),
    );
  });

  it("estimates the duration with the pace of the profile", (): void => {
    const origin = node("origin", 28, -15);
    const destination = node("destination", 28.001, -15);
    connect(origin, destination, 111);

    const route = new AccessibleRouteFinder().findRoute(
      new StreetGraph([origin, destination]),
      origin,
      destination,
      new AccessibilityCostPolicyFactory().create("wheelchair"),
    );

    expect(route?.estimatedDurationSeconds).toBe(Math.round(route!.distanceMeters));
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

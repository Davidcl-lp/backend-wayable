import { describe, expect, it } from "vitest";
import { GeoCoordinate } from "../../src/domain/models/GeoCoordinate.js";
import { StreetGraph } from "../../src/domain/models/StreetGraph.js";
import { StreetNode } from "../../src/domain/models/StreetNode.js";
import { StreetSegment } from "../../src/domain/models/StreetSegment.js";
import { AccessibleRouteFinder } from "../../src/domain/services/AccessibleRouteFinder.js";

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
    );

    expect(route).toBeUndefined();
  });
});

function node(id: string, latitude: number, longitude: number): StreetNode {
  return new StreetNode(id, new GeoCoordinate(latitude, longitude));
}

function connect(
  origin: StreetNode,
  destination: StreetNode,
  distanceMeters: number,
): void {
  origin.addOutgoingSegment(
    new StreetSegment(destination.id, distanceMeters, "test-way"),
  );
}

import { describe, expect, it } from "vitest";
import { StreetNetworkRepository } from "../../src/application/repositories/StreetNetworkRepository.js";
import { RoutePlanningService } from "../../src/application/services/RoutePlanningService.js";
import { GeoCoordinate } from "../../src/domain/models/GeoCoordinate.js";
import { StreetGraph } from "../../src/domain/models/StreetGraph.js";
import { StreetNode } from "../../src/domain/models/StreetNode.js";
import { StreetSegment } from "../../src/domain/models/StreetSegment.js";
import { AccessibilityCostPolicyFactory } from "../../src/domain/services/accessibility/AccessibilityCostPolicyFactory.js";
import { AccessibleRouteFinder } from "../../src/domain/services/AccessibleRouteFinder.js";

describe("RoutePlanningService", (): void => {
  it("loads a graph and returns the route between the closest nodes", async (): Promise<void> => {
    const originCoordinate = new GeoCoordinate(28, -15);
    const destinationCoordinate = new GeoCoordinate(28.001, -15);
    const originNode = new StreetNode("origin", originCoordinate);
    const destinationNode = new StreetNode("destination", destinationCoordinate);
    originNode.addOutgoingSegment(
      new StreetSegment("destination", 100, "way-1", {
        pathType: "footway",
        pedestrianAccess: "allowed",
        wheelchairAccess: "allowed",
        surface: "asphalt",
        smoothness: "good",
        sidewalkPresence: "separate",
        inclinePercent: 0,
        widthMeters: 1.5,
        isTunnel: false,
        isIndoor: false,
      }),
    );
    const service = new RoutePlanningService(
      new InMemoryStreetNetworkRepository(new StreetGraph([originNode, destinationNode])),
      new AccessibleRouteFinder(),
      new AccessibilityCostPolicyFactory(),
    );

    const route = await service.planRoute({
      origin: new GeoCoordinate(28.00001, -15),
      destination: destinationCoordinate,
      accessibilityProfile: "wheelchair",
    });

    expect(route?.nodes.map((currentNode) => currentNode.coordinate.toTuple())).toEqual([
      [28, -15],
      [28.001, -15],
    ]);
    expect(route?.profile).toBe("wheelchair");
  });

  it("returns no route when the graph is empty", async (): Promise<void> => {
    const service = new RoutePlanningService(
      new InMemoryStreetNetworkRepository(new StreetGraph([])),
      new AccessibleRouteFinder(),
      new AccessibilityCostPolicyFactory(),
    );

    const route = await service.planRoute({
      origin: new GeoCoordinate(28, -15),
      destination: new GeoCoordinate(28.001, -15),
      accessibilityProfile: "wheelchair",
    });

    expect(route).toBeUndefined();
  });
});

class InMemoryStreetNetworkRepository implements StreetNetworkRepository {
  public constructor(private readonly graph: StreetGraph) {}
  public async getStreetGraph(): Promise<StreetGraph> {
    return this.graph;
  }
}

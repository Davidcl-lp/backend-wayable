import { describe, expect, it } from "vitest";
import { OverpassStreetGraphMapper } from "../../src/infrastructure/overpass/OverpassStreetGraphMapper.js";
import { OverpassResponse } from "../../src/infrastructure/overpass/OverpassResponse.js";

describe("OverpassStreetGraphMapper", (): void => {
  it("maps ways into nodes connected in both directions", (): void => {
    const response: OverpassResponse = {
      elements: [
        { type: "way", id: 100, nodes: [1, 2], geometry: [
          { lat: 28, lon: -15 }, { lat: 28.001, lon: -15 },
        ], tags: { highway: "footway" } },
      ],
    };
    const graph = new OverpassStreetGraphMapper().toStreetGraph(response);

    expect(graph.findNodeById("1")?.outgoingSegments[0]?.destinationNodeId).toBe("2");
    expect(graph.findNodeById("2")?.outgoingSegments[0]?.destinationNodeId).toBe("1");
    expect(graph.findNodeById("1")?.outgoingSegments[0]?.distanceMeters).toBeCloseTo(111.19, 0);
  });

  it("ignores elements that are not ways", (): void => {
    const response: OverpassResponse = {
      elements: [{ type: "node", id: 3, lat: 28, lon: -15 }],
    };
    const graph = new OverpassStreetGraphMapper().toStreetGraph(response);

    expect(graph.nodes).toHaveLength(0);
  });
});

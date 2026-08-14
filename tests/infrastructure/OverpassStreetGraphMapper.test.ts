import { describe, expect, it } from "vitest";
import { OpenStreetMapAccessibilityAdapter } from "../../src/infrastructure/overpass/OpenStreetMapAccessibilityAdapter.js";
import { OverpassStreetGraphMapper } from "../../src/infrastructure/overpass/OverpassStreetGraphMapper.js";
import { OverpassResponse } from "../../src/infrastructure/overpass/OverpassResponse.js";

describe("OverpassStreetGraphMapper", (): void => {
  const mapper = new OverpassStreetGraphMapper(new OpenStreetMapAccessibilityAdapter());

  it("maps ways into nodes connected in both directions", (): void => {
    const response: OverpassResponse = {
      elements: [
        { type: "way", id: 100, nodes: [1, 2], geometry: [
          { lat: 28, lon: -15 }, { lat: 28.001, lon: -15 },
        ], tags: { highway: "footway" } },
      ],
    };
    const graph = mapper.toStreetGraph(response);

    expect(graph.findNodeById("1")?.outgoingSegments[0]?.destinationNodeId).toBe("2");
    expect(graph.findNodeById("2")?.outgoingSegments[0]?.destinationNodeId).toBe("1");
    expect(graph.findNodeById("1")?.outgoingSegments[0]?.distanceMeters).toBeCloseTo(111.19, 0);
  });

  it("keeps the accessibility of ways and tagged nodes", (): void => {
    const response: OverpassResponse = {
      elements: [
        { type: "node", id: 2, lat: 28.001, lon: -15, tags: { highway: "crossing", crossing: "traffic_signals" } },
        { type: "way", id: 100, nodes: [1, 2], geometry: [
          { lat: 28, lon: -15 }, { lat: 28.001, lon: -15 },
        ], tags: { highway: "footway", surface: "asphalt", incline: "4%" } },
      ],
    };
    const graph = mapper.toStreetGraph(response);

    expect(graph.findNodeById("1")?.outgoingSegments[0]?.accessibility).toMatchObject({ surface: "asphalt", inclinePercent: 4 });
    expect(graph.findNodeById("2")?.outgoingSegments[0]?.accessibility.inclinePercent).toBe(-4);
    expect(graph.findNodeById("2")?.accessibility.crossing?.hasSignals).toBe(true);
  });

  it("only connects one-way footways in their direction", (): void => {
    const response: OverpassResponse = {
      elements: [
        { type: "way", id: 101, nodes: [1, 2], geometry: [
          { lat: 28, lon: -15 }, { lat: 28.001, lon: -15 },
        ], tags: { highway: "footway", "oneway:foot": "yes" } },
      ],
    };
    const graph = mapper.toStreetGraph(response);

    expect(graph.findNodeById("1")?.outgoingSegments).toHaveLength(1);
    expect(graph.findNodeById("2")?.outgoingSegments).toHaveLength(0);
  });

  it("ignores elements that are not ways", (): void => {
    const response: OverpassResponse = {
      elements: [{ type: "node", id: 3, lat: 28, lon: -15 }],
    };
    const graph = mapper.toStreetGraph(response);

    expect(graph.nodes).toHaveLength(0);
  });
});

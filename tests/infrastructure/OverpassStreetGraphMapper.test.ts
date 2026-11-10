import { describe, expect, it } from "vitest";
import { OpenStreetMapAccessibilityAdapter } from "../../src/infrastructure/overpass/OpenStreetMapAccessibilityAdapter.js";
import { OverpassStreetGraphMapper } from "../../src/infrastructure/overpass/OverpassStreetGraphMapper.js";
import { OverpassResponse } from "../../src/infrastructure/overpass/OverpassResponse.js";

describe("OverpassStreetGraphMapper", (): void => {
  it("maps ways and tagged crossing nodes into the normalized domain", (): void => {
    const response: OverpassResponse = {
      elements: [
        { type: "node", id: 2, lat: 28.001, lon: -15, tags: {
          highway: "crossing", crossing: "traffic_signals", tactile_paving: "yes", kerb: "lowered",
        } },
        { type: "way", id: 100, nodes: [1, 2], geometry: [
          { lat: 28, lon: -15 }, { lat: 28.001, lon: -15 },
        ], tags: { highway: "footway", surface: "asphalt", wheelchair: "yes" } },
      ],
    };
    const graph = new OverpassStreetGraphMapper(
      new OpenStreetMapAccessibilityAdapter(),
    ).toStreetGraph(response);

    expect(graph.findNodeById("1")?.outgoingSegments[0]?.accessibility.surface).toBe("asphalt");
    expect(graph.findNodeById("2")?.accessibility.crossing?.hasSignals).toBe(true);
    expect(graph.findNodeById("2")?.accessibility.crossing?.hasTactilePaving).toBe(true);
  });

  it("respects pedestrian one-way direction", (): void => {
    const response: OverpassResponse = { elements: [{
      type: "way", id: 101, nodes: [1, 2], geometry: [
        { lat: 28, lon: -15 }, { lat: 28.001, lon: -15 },
      ], tags: { highway: "footway", "oneway:foot": "yes" },
    }] };
    const graph = new OverpassStreetGraphMapper(
      new OpenStreetMapAccessibilityAdapter(),
    ).toStreetGraph(response);

    expect(graph.findNodeById("1")?.outgoingSegments).toHaveLength(1);
    expect(graph.findNodeById("2")?.outgoingSegments).toHaveLength(0);
  });
});

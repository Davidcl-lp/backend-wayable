import { describe, expect, it } from "vitest";
import { OpenStreetMapAccessibilityAdapter } from "../../src/infrastructure/overpass/OpenStreetMapAccessibilityAdapter.js";

describe("OpenStreetMapAccessibilityAdapter", (): void => {
  const adapter = new OpenStreetMapAccessibilityAdapter();

  it("normalizes OSM way tags and reverses directional incline", (): void => {
    const tags = { highway: "steps", surface: "paving_stones", incline: "7%", width: "120 cm", ramp: "yes" };
    const forward = adapter.adaptWay(tags, "forward");
    const reverse = adapter.adaptWay(tags, "reverse");
    expect(forward).toMatchObject({ pathType: "steps", surface: "paving_stones", inclinePercent: 7, widthMeters: 1.2, hasWheelchairRamp: true });
    expect(reverse.inclinePercent).toBe(-7);
  });

  it("normalizes crossing, kerb and barrier information", (): void => {
    const node = adapter.adaptNode({
      highway: "crossing", crossing: "traffic_signals", kerb: "raised",
      "kerb:height": "4 cm", tactile_paving: "yes", barrier: "bollard",
    });
    expect(node.crossing).toMatchObject({ hasSignals: true, kerbType: "raised", kerbHeightMeters: 0.04, hasTactilePaving: true });
    expect(node.barrierPassability).toBe("restricted");
  });
});

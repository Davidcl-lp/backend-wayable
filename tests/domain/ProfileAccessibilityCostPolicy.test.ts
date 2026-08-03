import { describe, expect, it } from "vitest";
import { AccessibilityProfileType } from "../../src/domain/models/AccessibilityProfileType.js";
import { GeoCoordinate } from "../../src/domain/models/GeoCoordinate.js";
import { StreetNode } from "../../src/domain/models/StreetNode.js";
import { StreetSegmentAccessibility } from "../../src/domain/models/StreetAccessibility.js";
import { StreetSegment } from "../../src/domain/models/StreetSegment.js";
import { AccessibilityCostPolicyFactory } from "../../src/domain/services/accessibility/AccessibilityCostPolicyFactory.js";

describe("profile accessibility cost policies", (): void => {
  it("excludes stairs without a ramp for wheelchair users", (): void => {
    expect(evaluate("wheelchair", { pathType: "steps" }).traversable).toBe(false);
  });

  it("keeps stairs traversable but penalized for reduced mobility", (): void => {
    const result = evaluate("reduced_mobility", {
      pathType: "steps",
      stepCount: 4,
      hasHandrail: false,
    });
    expect(result.traversable).toBe(true);
    expect(result.warningCodes).toContain("stairs");
    expect(result.cost).toBeGreaterThan(100);
  });

  it("penalizes missing tactile and accessible signals for visual impairment", (): void => {
    const result = evaluate("visual_impairment", {}, {
      crossing: {
        hasSignals: true,
        hasMarkings: true,
        hasTactilePaving: false,
        hasSoundSignal: false,
        hasVibrationSignal: false,
        hasTactileArrow: false,
        kerbType: "lowered",
      },
      barrierPassability: "none",
      isElevator: false,
    });
    expect(result.warningCodes).toEqual(
      expect.arrayContaining(["missing_tactile_paving", "missing_accessible_signal"]),
    );
  });

  it("penalizes unregulated crossings for hearing impairment", (): void => {
    const result = evaluate("hearing_impairment", {}, {
      crossing: {
        hasSignals: false,
        hasMarkings: false,
        hasIsland: false,
        kerbType: "flush",
      },
      barrierPassability: "none",
      isElevator: false,
    });
    expect(result.warningCodes).toEqual(
      expect.arrayContaining(["unregulated_crossing", "unmarked_crossing"]),
    );
  });

  it("penalizes turns and complex environments for cognitive disability", (): void => {
    const previousNode = new StreetNode("previous", new GeoCoordinate(28, -15));
    const result = evaluate(
      "cognitive_disability",
      { isTunnel: true },
      undefined,
      previousNode,
    );
    expect(result.warningCodes).toEqual(
      expect.arrayContaining(["complex_environment", "complex_turn"]),
    );
  });

  it("excludes private and prohibited paths for every profile", (): void => {
    expect(evaluate("hearing_impairment", { pedestrianAccess: "private" }).traversable).toBe(false);
    expect(evaluate("cognitive_disability", { pedestrianAccess: "prohibited" }).cost).toBe(Number.POSITIVE_INFINITY);
  });

  it("excludes steep inclines and narrow paths for wheelchair users", (): void => {
    expect(evaluate("wheelchair", { inclinePercent: 9 }).traversable).toBe(false);
    expect(evaluate("wheelchair", { widthMeters: 0.8 }).traversable).toBe(false);
    expect(evaluate("wheelchair", { inclinePercent: 5 }).warningCodes).toContain("steep_incline");
  });

  it("adds the penalties to the length of the segment", (): void => {
    const result = evaluate("wheelchair", { surface: "cobblestone" });
    expect(result.cost).toBe(100 + 110);
    expect(result.penalties.get("surface")).toBe(110);
  });
});

type NodeAccessibility = StreetNode["accessibility"];

function evaluate(
  profile: AccessibilityProfileType,
  overrides: Partial<StreetSegmentAccessibility>,
  destinationAccessibility?: NodeAccessibility,
  previousNode?: StreetNode,
) {
  const fromNode = new StreetNode("from", new GeoCoordinate(28.0001, -15));
  const toNode = new StreetNode(
    "to",
    new GeoCoordinate(28.0001, -14.9999),
    destinationAccessibility,
  );
  const segment = new StreetSegment("to", 100, "test-way", attributes(overrides));
  return new AccessibilityCostPolicyFactory().create(profile).evaluate({
    fromNode,
    toNode,
    segment,
    ...(previousNode === undefined ? {} : { previousNode }),
  });
}

function attributes(
  overrides: Partial<StreetSegmentAccessibility>,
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

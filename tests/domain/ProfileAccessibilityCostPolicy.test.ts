import { describe, expect, it } from "vitest";
import { AccessibilityNeeds } from "../../src/domain/models/AccessibilityNeeds.js";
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
});

describe("combined accessibility needs", (): void => {
  const unregulatedCrossing: NodeAccessibility = {
    crossing: { hasSignals: false, hasMarkings: true, hasIsland: true, kerbType: "flush" },
    barrierPassability: "none",
    isElevator: false,
  };

  it("excludes a segment that any of the profiles excludes", (): void => {
    const hearingOnly = evaluate("hearing_impairment", { pathType: "steps" });
    const combined = evaluate(["wheelchair", "hearing_impairment"], { pathType: "steps" });
    expect(hearingOnly.traversable).toBe(true);
    expect(combined.traversable).toBe(false);
  });

  it("applies the strongest penalty once when profiles penalise the same factor", (): void => {
    const visual = evaluate("visual_impairment", {}, unregulatedCrossing);
    const hearing = evaluate("hearing_impairment", {}, unregulatedCrossing);
    const combined = evaluate(["visual_impairment", "hearing_impairment"], {}, unregulatedCrossing);
    const signalsPenalty = (result: ReturnType<typeof evaluate>): number =>
      result.penalties.get("crossing_signals") ?? 0;

    expect(signalsPenalty(combined)).toBe(Math.max(signalsPenalty(visual), signalsPenalty(hearing)));
    expect(combined.cost).toBeLessThan(visual.cost + hearing.cost - combined.distanceMeters);
  });

  it("adds penalties on different factors from each profile", (): void => {
    const combined = evaluate(["reduced_mobility", "visual_impairment"], {
      pathType: "steps",
      stepCount: 3,
      hasHandrail: true,
      hasStepContrast: false,
    });
    expect(combined.penalties.get("steps")).toBe(66);
    expect(combined.penalties.get("steps_contrast")).toBe(35);
    expect(combined.warningCodes).toContain("stairs");
  });

  it("keeps the preference of one profile when the other does not penalise it", (): void => {
    const lit = evaluate(["visual_impairment", "hearing_impairment"], { isLit: true });
    const unlit = evaluate(["visual_impairment", "hearing_impairment"], { isLit: false });
    expect(lit.cost).toBeLessThan(unlit.cost);
  });
});

type Profile = AccessibilityProfileType | readonly AccessibilityProfileType[];
type NodeAccessibility = StreetNode["accessibility"];

function evaluate(
  profile: Profile,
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
  return new AccessibilityCostPolicyFactory().create(
    AccessibilityNeeds.of(typeof profile === "string" ? [profile] : profile),
  ).evaluate({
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

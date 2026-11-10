import { describe, expect, it } from "vitest";
import { GeoCoordinate } from "../../src/domain/models/GeoCoordinate.js";
import {
  CrossingAccessibility,
  StreetSegmentAccessibility,
} from "../../src/domain/models/StreetAccessibility.js";
import { StreetNode } from "../../src/domain/models/StreetNode.js";
import { StreetSegment } from "../../src/domain/models/StreetSegment.js";
import { RouteManeuverBuilder } from "../../src/domain/services/RouteManeuverBuilder.js";

describe("RouteManeuverBuilder", (): void => {
  it("describes a corner, a signalled crossing, a change of street and the arrival", (): void => {
    const nodes = [
      node("a", 28.0, -15.0),
      node("b", 28.0005, -15.0),
      node("c", 28.0005, -14.9995),
      node("d", 28.0005, -14.9994, { hasSignals: true, hasSoundSignal: true, kerbType: "lowered" }),
      node("e", 28.0005, -14.9989),
      node("f", 28.001, -14.9989),
    ];
    const segments = [
      segment({ name: "Calle Triana", pathType: "sidewalk" }),
      segment({ name: "Calle Pérez Galdós", pathType: "sidewalk" }),
      segment({ pathType: "crossing" }),
      segment({ name: "Calle Pérez Galdós", pathType: "sidewalk" }),
      segment({ name: "Calle Viera y Clavijo", pathType: "sidewalk" }),
    ];

    const maneuvers = new RouteManeuverBuilder().build(nodes, segments);

    expect(maneuvers.map((maneuver) => [maneuver.type, maneuver.direction, maneuver.streetName])).toEqual([
      ["depart", "straight", "Calle Triana"],
      ["turn", "right", "Calle Pérez Galdós"],
      ["cross", "straight", undefined],
      ["continue", "straight", "Calle Pérez Galdós"],
      ["turn", "left", "Calle Viera y Clavijo"],
      ["arrive", "straight", "Calle Viera y Clavijo"],
    ]);
    expect(maneuvers[2]?.crossing).toEqual({ hasSignals: true, hasSoundSignal: true, kerbType: "lowered" });
    expect(maneuvers[0]?.bearingDegrees).toBeCloseTo(0, 0);
    expect(maneuvers[1]?.bearingDegrees).toBeCloseTo(90, 0);
    expect(maneuvers[1]?.distanceFromStartMeters).toBeCloseTo(55.6, 0);
    expect(maneuvers[0]?.distanceToNextMeters).toBeCloseTo(55.6, 0);
    const last = maneuvers[maneuvers.length - 1];
    const total = maneuvers.slice(0, -1).reduce((sum, maneuver) => sum + maneuver.distanceToNextMeters, 0);
    expect(last?.distanceFromStartMeters).toBeCloseTo(total, 6);
  });

  it("does not turn a gentle curve of the same street into maneuvers", (): void => {
    const nodes: StreetNode[] = [node("n0", 28.0, -15.0)];
    let bearing = 0;
    for (let index = 1; index < 10; index += 1) {
      bearing += 8;
      const previous = nodes[index - 1]!.coordinate;
      const radians = (bearing * Math.PI) / 180;
      nodes.push(node(`n${index}`, previous.latitude + 0.0002 * Math.cos(radians), previous.longitude + 0.0002 * Math.sin(radians)));
    }
    const segments = nodes.slice(1).map(() => segment({ name: "Avenida Marítima", pathType: "sidewalk" }));

    const maneuvers = new RouteManeuverBuilder().build(nodes, segments);

    expect(maneuvers.map((maneuver) => maneuver.type)).toEqual(["depart", "arrive"]);
  });

  it("announces steps with their count and merges decisions a few metres apart", (): void => {
    const nodes = [
      node("a", 28.0, -15.0),
      node("b", 28.0005, -15.0),
      node("c", 28.0005, -14.99998),
      node("d", 28.0005, -14.9995),
      node("e", 28.0008, -14.9995),
    ];
    const segments = [
      segment({ pathType: "footway" }),
      segment({ pathType: "footway" }),
      segment({ pathType: "steps", stepCount: 12 }),
      segment({ pathType: "footway" }),
    ];

    const maneuvers = new RouteManeuverBuilder().build(nodes, segments);

    expect(maneuvers.map((maneuver) => maneuver.type)).toEqual(["depart", "steps", "turn", "arrive"]);
    const steps = maneuvers.find((maneuver) => maneuver.type === "steps");
    expect(steps?.direction).toBe("right");
    expect(steps?.stepCount).toBe(12);
  });

  it("returns nothing for paths without segments", (): void => {
    expect(new RouteManeuverBuilder().build([node("a", 28, -15)], [])).toEqual([]);
  });
});

describe("GeoCoordinate.bearingTo", (): void => {
  it("measures compass bearings from north", (): void => {
    const origin = new GeoCoordinate(28, -15);
    expect(origin.bearingTo(new GeoCoordinate(28.001, -15))).toBeCloseTo(0, 1);
    expect(origin.bearingTo(new GeoCoordinate(28, -14.999))).toBeCloseTo(90, 0);
    expect(origin.bearingTo(new GeoCoordinate(27.999, -15))).toBeCloseTo(180, 1);
    expect(origin.bearingTo(new GeoCoordinate(28, -15.001))).toBeCloseTo(270, 0);
  });
});

function node(id: string, latitude: number, longitude: number, crossing?: CrossingAccessibility): StreetNode {
  return new StreetNode(
    id,
    new GeoCoordinate(latitude, longitude),
    crossing === undefined
      ? undefined
      : { crossing, barrierPassability: "none", isElevator: false },
  );
}

function segment(overrides: Partial<StreetSegmentAccessibility>): StreetSegment {
  return new StreetSegment("next", 10, "test-way", {
    pathType: "footway",
    pedestrianAccess: "allowed",
    wheelchairAccess: "allowed",
    surface: "asphalt",
    smoothness: "good",
    sidewalkPresence: "separate",
    isTunnel: false,
    isIndoor: false,
    ...overrides,
  });
}

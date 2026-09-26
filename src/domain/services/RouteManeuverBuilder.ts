import {
  ManeuverCrossing,
  ManeuverType,
  RouteManeuver,
  TurnDirection,
} from "../models/RouteManeuver.js";
import { CrossingAccessibility } from "../models/StreetAccessibility.js";
import { StreetNode } from "../models/StreetNode.js";
import { StreetSegment } from "../models/StreetSegment.js";

const turnAngleDegrees = 40;
const turnAngleWhenStreetChangesDegrees = 25;
const minimumSpacingMeters = 6;

interface Leg {
  readonly startIndex: number;
  readonly type: ManeuverType;
  readonly direction: TurnDirection;
}

export class RouteManeuverBuilder {
  public build(nodes: readonly StreetNode[], segments: readonly StreetSegment[]): RouteManeuver[] {
    if (nodes.length < 2 || segments.length !== nodes.length - 1) return [];

    const cumulativeDistances = this.cumulativeDistances(nodes);
    const legs: Leg[] = [{ startIndex: 0, type: this.typeOf(segments[0]!), direction: "straight" }];

    for (let index = 1; index < segments.length; index += 1) {
      const incoming = segments[index - 1]!;
      const outgoing = segments[index]!;
      const angle = this.turnAngle(nodes[index - 1]!, nodes[index]!, nodes[index + 1]!);
      const direction = this.directionFor(angle);
      const streetChanges = this.identityOf(incoming) !== this.identityOf(outgoing);
      const outgoingType = this.typeOf(outgoing);
      const entersSpecialPath =
        outgoingType !== "turn" && outgoing.accessibility.pathType !== incoming.accessibility.pathType;
      const bends =
        Math.abs(angle) >= turnAngleDegrees ||
        (streetChanges && Math.abs(angle) >= turnAngleWhenStreetChangesDegrees);

      if (!entersSpecialPath && !bends && !(streetChanges && outgoing.accessibility.name !== undefined)) {
        continue;
      }

      const previousLeg = legs[legs.length - 1]!;
      const spacing = cumulativeDistances[index]! - cumulativeDistances[previousLeg.startIndex]!;
      if (spacing < minimumSpacingMeters && previousLeg.startIndex !== 0) {
        legs[legs.length - 1] = { ...previousLeg, type: entersSpecialPath ? outgoingType : previousLeg.type };
        continue;
      }

      legs.push({
        startIndex: index,
        type: entersSpecialPath ? outgoingType : bends ? "turn" : "continue",
        direction: bends ? direction : "straight",
      });
    }

    const totalDistance = cumulativeDistances[cumulativeDistances.length - 1]!;
    const maneuvers = legs.map((leg: Leg, legIndex: number): RouteManeuver => {
      const nextStart = legs[legIndex + 1]?.startIndex ?? nodes.length - 1;
      return this.toManeuver(leg, nextStart, nodes, segments, cumulativeDistances);
    });
    const lastNode = nodes[nodes.length - 1]!;
    const lastSegment = segments[segments.length - 1]!;

    maneuvers.push({
      type: "arrive",
      direction: "straight",
      coordinate: lastNode.coordinate,
      bearingDegrees: nodes[nodes.length - 2]!.coordinate.bearingTo(lastNode.coordinate),
      distanceFromStartMeters: totalDistance,
      distanceToNextMeters: 0,
      pathType: lastSegment.accessibility.pathType,
      ...(lastSegment.accessibility.name === undefined ? {} : { streetName: lastSegment.accessibility.name }),
    });
    return maneuvers;
  }

  private toManeuver(
    leg: Leg,
    nextStartIndex: number,
    nodes: readonly StreetNode[],
    segments: readonly StreetSegment[],
    cumulativeDistances: readonly number[],
  ): RouteManeuver {
    const node = nodes[leg.startIndex]!;
    const specialIndex = this.findSegmentIndex(segments, leg, nextStartIndex);
    const segment = segments[specialIndex]!;
    const crossing =
      leg.type === "cross" ? this.findCrossing(nodes[specialIndex]!, nodes[specialIndex + 1]) : undefined;
    const distanceFromStart = cumulativeDistances[leg.startIndex]!;
    const nextDistance = cumulativeDistances[nextStartIndex]!;

    return {
      type: leg.startIndex === 0 && leg.type === "turn" ? "depart" : leg.type,
      direction: leg.direction,
      coordinate: node.coordinate,
      bearingDegrees: node.coordinate.bearingTo(nodes[leg.startIndex + 1]!.coordinate),
      distanceFromStartMeters: distanceFromStart,
      distanceToNextMeters: Math.max(0, nextDistance - distanceFromStart),
      pathType: segment.accessibility.pathType,
      ...(segment.accessibility.name === undefined ? {} : { streetName: segment.accessibility.name }),
      ...(crossing === undefined ? {} : { crossing }),
      ...(segment.accessibility.stepCount === undefined ? {} : { stepCount: segment.accessibility.stepCount }),
    };
  }

  private findSegmentIndex(segments: readonly StreetSegment[], leg: Leg, nextStartIndex: number): number {
    if (leg.type !== "cross" && leg.type !== "steps") return leg.startIndex;
    for (let index = leg.startIndex; index < nextStartIndex; index += 1) {
      if (this.typeOf(segments[index]!) === leg.type) return index;
    }
    return leg.startIndex;
  }

  private findCrossing(start: StreetNode, end: StreetNode | undefined): ManeuverCrossing {
    const details: CrossingAccessibility | undefined = start.accessibility.crossing ?? end?.accessibility.crossing;
    if (details === undefined) return { kerbType: "unknown" };
    return {
      kerbType: details.kerbType,
      ...(details.hasSignals === undefined ? {} : { hasSignals: details.hasSignals }),
      ...(details.hasSoundSignal === undefined ? {} : { hasSoundSignal: details.hasSoundSignal }),
      ...(details.hasTactilePaving === undefined ? {} : { hasTactilePaving: details.hasTactilePaving }),
    };
  }

  private typeOf(segment: StreetSegment): ManeuverType {
    if (segment.accessibility.pathType === "crossing") return "cross";
    if (segment.accessibility.pathType === "steps") return "steps";
    return "turn";
  }

  private identityOf(segment: StreetSegment): string {
    return segment.accessibility.name ?? `#${segment.accessibility.pathType}`;
  }

  private turnAngle(previous: StreetNode, middle: StreetNode, next: StreetNode): number {
    const incoming = previous.coordinate.bearingTo(middle.coordinate);
    const outgoing = middle.coordinate.bearingTo(next.coordinate);
    return normalizeAngle(outgoing - incoming);
  }

  private directionFor(angle: number): TurnDirection {
    const magnitude = Math.abs(angle);
    if (magnitude < 25) return "straight";
    if (magnitude >= 160) return "u_turn";
    const side = angle > 0 ? "right" : "left";
    if (magnitude < 60) return `slight_${side}`;
    if (magnitude < 125) return side;
    return `sharp_${side}`;
  }

  private cumulativeDistances(nodes: readonly StreetNode[]): number[] {
    const distances = [0];
    for (let index = 1; index < nodes.length; index += 1) {
      distances.push(distances[index - 1]! + nodes[index - 1]!.coordinate.distanceTo(nodes[index]!.coordinate));
    }
    return distances;
  }
}

export function normalizeAngle(angle: number): number {
  const wrapped = ((angle % 360) + 360) % 360;
  return wrapped > 180 ? wrapped - 360 : wrapped;
}

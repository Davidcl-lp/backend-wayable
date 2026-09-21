import { GeoCoordinate } from "./GeoCoordinate.js";
import { KerbType, PathType } from "./StreetAccessibility.js";

export type ManeuverType =
  | "depart"
  | "continue"
  | "turn"
  | "cross"
  | "steps"
  | "arrive";

export type TurnDirection =
  | "straight"
  | "slight_left"
  | "left"
  | "sharp_left"
  | "slight_right"
  | "right"
  | "sharp_right"
  | "u_turn";

export interface ManeuverCrossing {
  readonly hasSignals?: boolean;
  readonly hasSoundSignal?: boolean;
  readonly hasTactilePaving?: boolean;
  readonly kerbType: KerbType;
}

export interface RouteManeuver {
  readonly type: ManeuverType;
  readonly direction: TurnDirection;
  readonly coordinate: GeoCoordinate;
  readonly bearingDegrees: number;
  readonly distanceFromStartMeters: number;
  readonly distanceToNextMeters: number;
  readonly pathType: PathType;
  readonly streetName?: string;
  readonly crossing?: ManeuverCrossing;
  readonly stepCount?: number;
}

import { AccessibilityProfileType } from "./AccessibilityProfileType.js";

export interface NormalizedRouteImpact {
  readonly sourceId: string;
  readonly penaltyMeters: number;
  readonly blockedProfiles: readonly AccessibilityProfileType[];
}

export type PedestrianAccess =
  | "allowed"
  | "permissive"
  | "private"
  | "prohibited"
  | "unknown";

export type WheelchairAccess =
  | "allowed"
  | "limited"
  | "prohibited"
  | "unknown";

export type PathType =
  | "sidewalk"
  | "footway"
  | "crossing"
  | "pedestrian"
  | "living_street"
  | "residential"
  | "service"
  | "cycleway"
  | "steps"
  | "road"
  | "other";

export type SurfaceType =
  | "asphalt"
  | "concrete"
  | "paving_stones"
  | "compacted"
  | "fine_gravel"
  | "gravel"
  | "cobblestone"
  | "ground"
  | "grass"
  | "sand"
  | "mud"
  | "metal"
  | "wood"
  | "unknown";

export type SmoothnessType =
  | "excellent"
  | "good"
  | "intermediate"
  | "bad"
  | "very_bad"
  | "impassable"
  | "unknown";

export type SidewalkPresence =
  | "both"
  | "left"
  | "right"
  | "separate"
  | "none"
  | "unknown";

export type KerbType =
  | "flush"
  | "lowered"
  | "raised"
  | "none"
  | "unknown";

export type BarrierPassability =
  | "passable"
  | "restricted"
  | "prohibited"
  | "none";

export interface StreetSegmentAccessibility {
  readonly pathType: PathType;
  readonly pedestrianAccess: PedestrianAccess;
  readonly wheelchairAccess: WheelchairAccess;
  readonly surface: SurfaceType;
  readonly smoothness: SmoothnessType;
  readonly sidewalkPresence: SidewalkPresence;
  readonly inclinePercent?: number;
  readonly widthMeters?: number;
  readonly stepCount?: number;
  readonly hasWheelchairRamp?: boolean;
  readonly hasHandrail?: boolean;
  readonly hasStepContrast?: boolean;
  readonly isLit?: boolean;
  readonly isSegregated?: boolean;
  readonly isTunnel: boolean;
  readonly isIndoor: boolean;
  readonly name?: string;
  readonly routeImpacts?: readonly NormalizedRouteImpact[];
}

export interface CrossingAccessibility {
  readonly hasSignals?: boolean;
  readonly hasMarkings?: boolean;
  readonly hasIsland?: boolean;
  readonly hasTactilePaving?: boolean;
  readonly hasSoundSignal?: boolean;
  readonly hasVibrationSignal?: boolean;
  readonly hasTactileArrow?: boolean;
  readonly kerbType: KerbType;
  readonly kerbHeightMeters?: number;
}

export interface StreetNodeAccessibility {
  readonly crossing?: CrossingAccessibility;
  readonly barrierPassability: BarrierPassability;
  readonly isElevator: boolean;
}

export const defaultStreetNodeAccessibility: StreetNodeAccessibility = {
  barrierPassability: "none",
  isElevator: false,
};

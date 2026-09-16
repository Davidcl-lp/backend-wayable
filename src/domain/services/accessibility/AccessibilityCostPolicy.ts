import { AccessibilityProfileType } from "../../models/AccessibilityProfileType.js";
import { AccessibilityWarningCode } from "../../models/AccessibilityWarning.js";
import { StreetNode } from "../../models/StreetNode.js";
import { StreetSegment } from "../../models/StreetSegment.js";

export interface TraversalContext {
  readonly fromNode: StreetNode;
  readonly toNode: StreetNode;
  readonly segment: StreetSegment;
  readonly previousNode?: StreetNode;
  readonly previousSegment?: StreetSegment;
}

export type PenaltyFactor =
  | "barrier"
  | `community_obstacle:${string}`
  | "wheelchair_limited_access"
  | "surface"
  | "smoothness"
  | "incline"
  | "width"
  | "crossing_kerb"
  | "crossing_island"
  | "crossing_signals"
  | "crossing_markings"
  | "crossing_tactile_paving"
  | "crossing_accessible_signal"
  | "steps"
  | "steps_handrail"
  | "steps_contrast"
  | "lighting"
  | "complex_environment"
  | "unnamed_path"
  | "turn";

export interface TraversalEvaluation {
  readonly traversable: boolean;
  readonly cost: number;
  readonly distanceMeters: number;
  readonly penalties: ReadonlyMap<PenaltyFactor, number>;
  readonly knownAttributes: number;
  readonly evaluatedAttributes: number;
  readonly warningCodes: readonly AccessibilityWarningCode[];
}

export interface AccessibilityCostPolicy {
  readonly profileType: AccessibilityProfileType;
  evaluate(context: TraversalContext): TraversalEvaluation;
}

import { AccessibilityNeeds } from "../../models/AccessibilityNeeds.js";
import { AccessibilityProfileType } from "../../models/AccessibilityProfileType.js";
import { StreetSegmentAccessibility } from "../../models/StreetAccessibility.js";
import {
  AccessibilityCostPolicy,
  TraversalContext,
  TraversalEvaluation,
} from "./AccessibilityCostPolicy.js";
import { TraversalEvaluationBuilder } from "./TraversalEvaluationBuilder.js";

export class ProfileAccessibilityCostPolicy implements AccessibilityCostPolicy {
  public readonly needs: AccessibilityNeeds;

  public constructor(public readonly profileType: AccessibilityProfileType) {
    this.needs = AccessibilityNeeds.of([profileType]);
  }

  public evaluate(context: TraversalContext): TraversalEvaluation {
    const evaluation = new TraversalEvaluationBuilder(
      context.segment.distanceMeters,
    );

    this.applyCommonRules(context, evaluation);
    if (!evaluation.isTraversable) {
      return evaluation.build();
    }

    switch (this.profileType) {
      case "wheelchair":
        this.applyWheelchairRules(context, evaluation);
        break;
      case "reduced_mobility":
        this.applyReducedMobilityRules(context, evaluation);
        break;
      case "visual_impairment":
        this.applyVisualImpairmentRules(context, evaluation);
        break;
      case "hearing_impairment":
        this.applyHearingImpairmentRules(context, evaluation);
        break;
      case "cognitive_disability":
        this.applyCognitiveDisabilityRules(context, evaluation);
        break;
    }

    return evaluation.build();
  }

  private applyCommonRules(
    context: TraversalContext,
    evaluation: TraversalEvaluationBuilder,
  ): void {
    const access = context.segment.accessibility.pedestrianAccess;
    if (access === "prohibited" || access === "private") {
      evaluation.exclude();
    }

    const barrier = context.toNode.accessibility.barrierPassability;
    if (barrier === "prohibited") {
      evaluation.exclude();
    } else if (barrier === "restricted") {
      evaluation.addPenalty(100, "barrier", "uncertain_barrier");
    }

    for (const impact of context.segment.accessibility.routeImpacts ?? []) {
      if (impact.blockedProfiles.includes(this.profileType)) {
        evaluation.exclude();
      } else {
        evaluation.addPenalty(
          impact.penaltyMeters,
          `community_obstacle:${impact.sourceId}`,
          "community_obstacle_reported",
        );
      }
    }
  }

  private applyWheelchairRules(
    context: TraversalContext,
    evaluation: TraversalEvaluationBuilder,
  ): void {
    const attributes = context.segment.accessibility;
    const crossing = context.toNode.accessibility.crossing;

    if (
      attributes.wheelchairAccess === "prohibited" ||
      (attributes.pathType === "steps" &&
        attributes.hasWheelchairRamp !== true)
    ) {
      evaluation.exclude();
      return;
    }

    if (attributes.wheelchairAccess === "limited") {
      evaluation.addPenalty(150, "wheelchair_limited_access");
    }

    this.evaluateWheelSurface(attributes, evaluation, true);
    this.evaluateIncline(attributes, evaluation, 8, 3);
    this.evaluateWidth(attributes, evaluation, 0.9, 1.2);

    if (crossing !== undefined) {
      const kerbIsKnown =
        crossing.kerbType !== "unknown" ||
        crossing.kerbHeightMeters !== undefined;
      evaluation.inspect(kerbIsKnown);
      if (!kerbIsKnown) {
        evaluation.addPenalty(35, "crossing_kerb", "unknown_crossing_kerb");
      }
      if (
        crossing.kerbType === "raised" ||
        (crossing.kerbHeightMeters !== undefined &&
          crossing.kerbHeightMeters > 0.03)
      ) {
        evaluation.exclude();
      }
    }
  }

  private applyReducedMobilityRules(
    context: TraversalContext,
    evaluation: TraversalEvaluationBuilder,
  ): void {
    const attributes = context.segment.accessibility;
    this.evaluateWheelSurface(attributes, evaluation, false);
    this.evaluateIncline(attributes, evaluation, 14, 5);
    this.evaluateWidth(attributes, evaluation, 0.75, 1);

    if (attributes.pathType === "steps") {
      const steps = attributes.stepCount ?? 6;
      evaluation.inspect(attributes.stepCount !== undefined);
      evaluation.addPenalty(steps * 22, "steps", "stairs");
      if (attributes.hasHandrail !== true) {
        evaluation.addPenalty(60, "steps_handrail");
      }
    }

    const crossing = context.toNode.accessibility.crossing;
    if (crossing !== undefined) {
      evaluation.inspect(crossing.hasIsland !== undefined);
      if (crossing.hasIsland !== true) evaluation.addPenalty(25, "crossing_island");
    }
  }

  private applyVisualImpairmentRules(
    context: TraversalContext,
    evaluation: TraversalEvaluationBuilder,
  ): void {
    const attributes = context.segment.accessibility;
    const crossing = context.toNode.accessibility.crossing;

    if (attributes.pathType === "steps") {
      evaluation.addPenalty(45, "steps", "stairs");
      if (attributes.hasHandrail !== true) {
        evaluation.addPenalty(65, "steps_handrail");
      }
      if (attributes.hasStepContrast !== true) {
        evaluation.addPenalty(35, "steps_contrast");
      }
    }

    this.evaluateLighting(attributes, evaluation);

    if (crossing !== undefined) {
      evaluation.inspect(crossing.hasSignals !== undefined);
      evaluation.inspect(crossing.hasMarkings !== undefined);
      evaluation.inspect(crossing.hasTactilePaving !== undefined);
      evaluation.inspect(
        crossing.hasSoundSignal !== undefined ||
          crossing.hasVibrationSignal !== undefined ||
          crossing.hasTactileArrow !== undefined,
      );
      if (crossing.hasSignals !== true) {
        evaluation.addPenalty(110, "crossing_signals", "unregulated_crossing");
      }
      if (crossing.hasMarkings === false) {
        evaluation.addPenalty(70, "crossing_markings", "unmarked_crossing");
      }
      if (crossing.hasTactilePaving !== true) {
        evaluation.addPenalty(100, "crossing_tactile_paving", "missing_tactile_paving");
      }
      if (
        crossing.hasSoundSignal !== true &&
        crossing.hasVibrationSignal !== true &&
        crossing.hasTactileArrow !== true
      ) {
        evaluation.addPenalty(80, "crossing_accessible_signal", "missing_accessible_signal");
      }
    }
  }

  private applyHearingImpairmentRules(
    context: TraversalContext,
    evaluation: TraversalEvaluationBuilder,
  ): void {
    const crossing = context.toNode.accessibility.crossing;
    if (crossing === undefined) {
      return;
    }

    evaluation.inspect(crossing.hasSignals !== undefined);
    evaluation.inspect(crossing.hasMarkings !== undefined);
    evaluation.inspect(crossing.hasIsland !== undefined);

    if (crossing.hasSignals !== true) {
      evaluation.addPenalty(55, "crossing_signals", "unregulated_crossing");
    }
    if (crossing.hasMarkings === false) {
      evaluation.addPenalty(45, "crossing_markings", "unmarked_crossing");
    }
    if (crossing.hasIsland === false) {
      evaluation.addPenalty(20, "crossing_island");
    }
  }

  private applyCognitiveDisabilityRules(
    context: TraversalContext,
    evaluation: TraversalEvaluationBuilder,
  ): void {
    const attributes = context.segment.accessibility;
    const crossing = context.toNode.accessibility.crossing;

    if (attributes.isTunnel || attributes.isIndoor) {
      evaluation.addPenalty(80, "complex_environment", "complex_environment");
    }
    if (attributes.pathType === "steps") {
      evaluation.addPenalty(35, "steps", "stairs");
    }
    if (crossing !== undefined && crossing.hasSignals !== true) {
      evaluation.inspect(crossing.hasSignals !== undefined);
      evaluation.addPenalty(70, "crossing_signals", "unregulated_crossing");
    }
    evaluation.inspect(attributes.name !== undefined);
    if (attributes.name === undefined) {
      evaluation.addPenalty(12, "unnamed_path");
    }

    const turnAngle = this.calculateTurnAngle(context);
    if (turnAngle > 35) {
      evaluation.addPenalty(turnAngle > 100 ? 70 : 35, "turn", "complex_turn");
    }
  }

  private evaluateWheelSurface(
    attributes: StreetSegmentAccessibility,
    evaluation: TraversalEvaluationBuilder,
    excludeSoftSurfaces: boolean,
  ): void {
    evaluation.inspect(attributes.surface !== "unknown");
    evaluation.inspect(attributes.smoothness !== "unknown");

    if (attributes.surface === "unknown") {
      evaluation.addPenalty(25, "surface", "unknown_surface");
    } else if (
      ["sand", "mud", "grass", "ground"].includes(attributes.surface)
    ) {
      if (excludeSoftSurfaces) {
        evaluation.exclude();
      } else {
        evaluation.addPenalty(180, "surface", "rough_surface");
      }
    } else if (
      ["gravel", "cobblestone"].includes(attributes.surface)
    ) {
      evaluation.addPenalty(110, "surface", "rough_surface");
    } else if (
      ["paving_stones", "fine_gravel", "wood"].includes(attributes.surface)
    ) {
      evaluation.addPenalty(35, "surface", "rough_surface");
    }

    if (attributes.smoothness === "unknown") {
      evaluation.addPenalty(15, "smoothness", "unknown_smoothness");
    } else if (
      ["bad", "very_bad", "impassable"].includes(attributes.smoothness)
    ) {
      if (excludeSoftSurfaces) {
        evaluation.exclude();
      } else {
        evaluation.addPenalty(150, "smoothness", "rough_surface");
      }
    } else if (attributes.smoothness === "intermediate") {
      evaluation.addPenalty(25, "smoothness", "rough_surface");
    }
  }

  private evaluateIncline(
    attributes: StreetSegmentAccessibility,
    evaluation: TraversalEvaluationBuilder,
    maximumPercent: number,
    preferredMaximumPercent: number,
  ): void {
    evaluation.inspect(attributes.inclinePercent !== undefined);
    if (attributes.inclinePercent === undefined) {
      evaluation.addPenalty(20, "incline", "unknown_incline");
      return;
    }

    const incline = Math.abs(attributes.inclinePercent);
    if (incline > maximumPercent) {
      evaluation.exclude();
    } else if (incline > preferredMaximumPercent) {
      evaluation.addPenalty(incline * 12, "incline", "steep_incline");
    }
  }

  private evaluateWidth(
    attributes: StreetSegmentAccessibility,
    evaluation: TraversalEvaluationBuilder,
    minimumMeters: number,
    preferredMinimumMeters: number,
  ): void {
    evaluation.inspect(attributes.widthMeters !== undefined);
    if (attributes.widthMeters === undefined) {
      evaluation.addPenalty(20, "width", "unknown_width");
    } else if (attributes.widthMeters < minimumMeters) {
      evaluation.exclude();
    } else if (attributes.widthMeters < preferredMinimumMeters) {
      evaluation.addPenalty(55, "width", "narrow_path");
    }
  }

  private evaluateLighting(
    attributes: StreetSegmentAccessibility,
    evaluation: TraversalEvaluationBuilder,
  ): void {
    evaluation.inspect(attributes.isLit !== undefined);
    if (attributes.isLit === false) {
      evaluation.addPenalty(45, "lighting", "unlit_segment");
    } else if (attributes.isLit === undefined) {
      evaluation.addPenalty(10, "lighting");
    }
  }

  private calculateTurnAngle(context: TraversalContext): number {
    if (context.previousNode === undefined) {
      return 0;
    }

    const incomingLatitude =
      context.fromNode.coordinate.latitude -
      context.previousNode.coordinate.latitude;
    const incomingLongitude =
      context.fromNode.coordinate.longitude -
      context.previousNode.coordinate.longitude;
    const outgoingLatitude =
      context.toNode.coordinate.latitude - context.fromNode.coordinate.latitude;
    const outgoingLongitude =
      context.toNode.coordinate.longitude -
      context.fromNode.coordinate.longitude;
    const dotProduct =
      incomingLatitude * outgoingLatitude +
      incomingLongitude * outgoingLongitude;
    const magnitudeProduct =
      Math.hypot(incomingLatitude, incomingLongitude) *
      Math.hypot(outgoingLatitude, outgoingLongitude);

    if (magnitudeProduct === 0) {
      return 0;
    }

    const normalizedDotProduct = Math.min(
      1,
      Math.max(-1, dotProduct / magnitudeProduct),
    );
    return (Math.acos(normalizedDotProduct) * 180) / Math.PI;
  }
}

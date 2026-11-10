import { AccessibilityNeeds } from "../../models/AccessibilityNeeds.js";
import { AccessibilityWarningCode } from "../../models/AccessibilityWarning.js";
import {
  AccessibilityCostPolicy,
  PenaltyFactor,
  TraversalContext,
  TraversalEvaluation,
} from "./AccessibilityCostPolicy.js";

export class CombinedAccessibilityCostPolicy implements AccessibilityCostPolicy {
  public constructor(
    public readonly needs: AccessibilityNeeds,
    private readonly profilePolicies: readonly AccessibilityCostPolicy[],
  ) {
    if (profilePolicies.length === 0) {
      throw new RangeError("A combined policy needs at least one profile policy.");
    }
  }

  public evaluate(context: TraversalContext): TraversalEvaluation {
    const evaluations = this.profilePolicies.map(
      (policy: AccessibilityCostPolicy): TraversalEvaluation => policy.evaluate(context),
    );
    const distanceMeters = context.segment.distanceMeters;
    const warningCodes = new Set<AccessibilityWarningCode>();
    let knownAttributes = 0;
    let evaluatedAttributes = 0;

    for (const evaluation of evaluations) {
      evaluation.warningCodes.forEach((code: AccessibilityWarningCode): void => {
        warningCodes.add(code);
      });
      knownAttributes += evaluation.knownAttributes;
      evaluatedAttributes += evaluation.evaluatedAttributes;
    }

    const isTraversable = evaluations.every(
      (evaluation: TraversalEvaluation): boolean => evaluation.traversable,
    );
    const penalties = isTraversable
      ? this.strongestPenaltyPerFactor(evaluations)
      : new Map<PenaltyFactor, number>();
    const totalPenalty = Array.from(penalties.values()).reduce(
      (sum: number, penalty: number): number => sum + penalty,
      0,
    );

    return {
      traversable: isTraversable,
      cost: isTraversable ? distanceMeters + totalPenalty : Number.POSITIVE_INFINITY,
      distanceMeters,
      penalties,
      knownAttributes,
      evaluatedAttributes,
      warningCodes: Array.from(warningCodes),
    };
  }

  private strongestPenaltyPerFactor(
    evaluations: readonly TraversalEvaluation[],
  ): Map<PenaltyFactor, number> {
    const penalties = new Map<PenaltyFactor, number>();
    for (const evaluation of evaluations) {
      evaluation.penalties.forEach((penalty: number, factor: PenaltyFactor): void => {
        penalties.set(factor, Math.max(penalties.get(factor) ?? 0, penalty));
      });
    }
    return penalties;
  }
}

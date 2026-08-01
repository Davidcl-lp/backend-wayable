import { AccessibilityWarningCode } from "../../models/AccessibilityWarning.js";
import { PenaltyFactor, TraversalEvaluation } from "./AccessibilityCostPolicy.js";

export class TraversalEvaluationBuilder {
  private readonly penalties = new Map<PenaltyFactor, number>();
  private knownAttributeCount = 0;
  private evaluatedAttributeCount = 0;
  private traversable = true;
  private readonly warningCodeSet = new Set<AccessibilityWarningCode>();

  public constructor(private readonly distanceMeters: number) {}

  public get isTraversable(): boolean {
    return this.traversable;
  }

  public exclude(): void {
    this.traversable = false;
  }

  public addPenalty(
    equivalentMeters: number,
    factor: PenaltyFactor,
    warningCode?: AccessibilityWarningCode,
  ): void {
    this.penalties.set(
      factor,
      (this.penalties.get(factor) ?? 0) + Math.max(0, equivalentMeters),
    );
    if (warningCode !== undefined) {
      this.warningCodeSet.add(warningCode);
    }
  }

  public inspect(isKnown: boolean): void {
    this.evaluatedAttributeCount += 1;
    if (isKnown) {
      this.knownAttributeCount += 1;
    }
  }

  public build(): TraversalEvaluation {
    const totalPenalty = Array.from(this.penalties.values()).reduce(
      (sum: number, penalty: number): number => sum + penalty,
      0,
    );
    return {
      traversable: this.traversable,
      cost: this.traversable
        ? this.distanceMeters + totalPenalty
        : Number.POSITIVE_INFINITY,
      distanceMeters: this.distanceMeters,
      penalties: new Map(this.penalties),
      knownAttributes: this.knownAttributeCount,
      evaluatedAttributes: this.evaluatedAttributeCount,
      warningCodes: Array.from(this.warningCodeSet),
    };
  }
}

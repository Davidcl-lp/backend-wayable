export type CommunityLevel = "new" | "contributor" | "trusted" | "expert";

export interface UserReputationData {
  readonly userId: string;
  readonly positiveEvidence: number;
  readonly negativeEvidence: number;
  readonly score: number;
  readonly version: number;
}

export class UserReputation {
  public static readonly neutralScore = 50;

  public constructor(public readonly data: UserReputationData) {}

  public get voteWeight(): number {
    return Math.min(1.5, Math.max(0.75, 0.5 + this.data.score / 100));
  }

  public get level(): CommunityLevel {
    if (this.data.score >= 85 && this.totalEvidence >= 15) return "expert";
    if (this.data.score >= 70 && this.totalEvidence >= 8) return "trusted";
    if (this.totalEvidence >= 3) return "contributor";
    return "new";
  }

  public get totalEvidence(): number {
    return this.data.positiveEvidence + this.data.negativeEvidence;
  }

  public static calculateScore(
    positiveEvidence: number,
    negativeEvidence: number,
  ): number {
    const prior = 3;
    return (
      (100 * (positiveEvidence + prior)) /
      (positiveEvidence + negativeEvidence + 2 * prior)
    );
  }
}

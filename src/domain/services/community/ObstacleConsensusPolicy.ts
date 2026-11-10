import { ObstacleVote } from "../../models/ObstacleVote.js";
import { PhysicalObstacleStatus } from "../../models/PhysicalObstacle.js";

export interface ObstacleConsensusInput {
  readonly currentStatus: PhysicalObstacleStatus;
  readonly authorWeight: number;
  readonly permanence: "temporary" | "permanent" | "unknown";
  readonly expectedEndAt?: Date;
  readonly votes: readonly ObstacleVote[];
  readonly now: Date;
}

export interface ObstacleConsensusResult {
  readonly status: PhysicalObstacleStatus;
  readonly confidence: number;
  readonly reason: string;
}

export class ObstacleConsensusPolicy {
  private static readonly priorEvidence = 2;

  public calculate(input: ObstacleConsensusInput): ObstacleConsensusResult {
    if (
      input.permanence === "temporary" &&
      input.expectedEndAt !== undefined &&
      input.expectedEndAt <= input.now &&
      !this.hasRecentPresenceConfirmation(input.votes, input.now)
    ) {
      return { status: "expired", confidence: 0, reason: "Temporary obstacle expired." };
    }

    const presentVotes = input.votes.filter((vote): boolean => vote.value === "confirm_present");
    const resolvedVotes = input.votes.filter((vote): boolean => vote.value === "confirm_resolved");
    const inaccurateVotes = input.votes.filter((vote): boolean => vote.value === "reject_inaccurate");
    const positiveEvidence =
      ObstacleConsensusPolicy.priorEvidence +
      input.authorWeight +
      this.sumWeights(presentVotes);
    const negativeEvidence =
      ObstacleConsensusPolicy.priorEvidence +
      this.sumWeights([...resolvedVotes, ...inaccurateVotes]);
    const confidence = positiveEvidence / (positiveEvidence + negativeEvidence);

    if (
      ["verified", "disputed"].includes(input.currentStatus) &&
      resolvedVotes.length >= 2 &&
      this.sumWeights(resolvedVotes) > this.sumWeights(presentVotes)
    ) {
      return { status: "resolved", confidence, reason: "Independent users confirmed that the obstacle is no longer present." };
    }
    if (presentVotes.length >= 2 && confidence >= 0.7) {
      return { status: "verified", confidence, reason: "The obstacle reached the verification threshold." };
    }
    if (inaccurateVotes.length >= 3 && confidence <= 0.3) {
      return { status: "rejected", confidence, reason: "The obstacle reached the rejection threshold." };
    }
    if (
      (presentVotes.length >= 2 && negativeEvidence - ObstacleConsensusPolicy.priorEvidence >= 2) ||
      (input.votes.length >= 4 && confidence >= 0.4 && confidence <= 0.6)
    ) {
      return { status: "disputed", confidence, reason: "The available observations are contradictory." };
    }
    return { status: "pending", confidence, reason: "More independent observations are required." };
  }

  private hasRecentPresenceConfirmation(
    votes: readonly ObstacleVote[],
    now: Date,
  ): boolean {
    const sevenDaysInMilliseconds = 7 * 24 * 60 * 60 * 1_000;
    return votes.some(
      (vote): boolean =>
        vote.value === "confirm_present" &&
        now.getTime() - vote.observedAt.getTime() <= sevenDaysInMilliseconds,
    );
  }

  private sumWeights(votes: readonly ObstacleVote[]): number {
    return votes.reduce((sum: number, vote: ObstacleVote): number => sum + vote.weightAtCast, 0);
  }
}

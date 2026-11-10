import { ObstacleVoteValue } from "../../models/ObstacleVote.js";
import { PhysicalObstacleStatus } from "../../models/PhysicalObstacle.js";

export type ReputationOutcome = "positive" | "negative" | "none";

export class ReputationPolicy {
  public authorOutcome(
    previousStatus: PhysicalObstacleStatus,
    nextStatus: PhysicalObstacleStatus,
  ): ReputationOutcome {
    if (previousStatus !== "verified" && nextStatus === "verified") return "positive";
    if (previousStatus !== "rejected" && nextStatus === "rejected") return "negative";
    return "none";
  }

  public voterOutcome(
    voteValue: ObstacleVoteValue,
    stableStatus: PhysicalObstacleStatus,
  ): ReputationOutcome {
    if (stableStatus === "verified") {
      return voteValue === "confirm_present" ? "positive" : "negative";
    }
    if (stableStatus === "rejected") {
      return voteValue === "reject_inaccurate" ? "positive" : "negative";
    }
    if (stableStatus === "resolved") {
      return voteValue === "confirm_resolved" ? "positive" : "none";
    }
    return "none";
  }
}

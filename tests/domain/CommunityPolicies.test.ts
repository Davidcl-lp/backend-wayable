import { describe, expect, it } from "vitest";
import { ObstacleVote } from "../../src/domain/models/ObstacleVote.js";
import { UserReputation } from "../../src/domain/models/UserReputation.js";
import { ObstacleConsensusPolicy } from "../../src/domain/services/community/ObstacleConsensusPolicy.js";
import { ReputationPolicy } from "../../src/domain/services/community/ReputationPolicy.js";

describe("ObstacleConsensusPolicy", (): void => {
  const policy = new ObstacleConsensusPolicy();

  it("verifies an obstacle only after two independent confirmations", (): void => {
    const result = policy.calculate({
      currentStatus: "pending", authorWeight: 1, permanence: "permanent",
      votes: [vote("one", "confirm_present", 1), vote("two", "confirm_present", 1)],
      now: new Date("2026-09-29T12:00:00Z"),
    });
    expect(result.status).toBe("verified");
    expect(result.confidence).toBeGreaterThanOrEqual(0.7);
  });

  it("keeps a single report pending even when its author has maximum weight", (): void => {
    const result = policy.calculate({
      currentStatus: "pending", authorWeight: 1.5, permanence: "permanent",
      votes: [], now: new Date("2026-09-29T12:00:00Z"),
    });
    expect(result.status).toBe("pending");
  });

  it("resolves a verified obstacle after independent recent resolution votes", (): void => {
    const result = policy.calculate({
      currentStatus: "verified", authorWeight: 1, permanence: "permanent",
      votes: [vote("one", "confirm_resolved", 1.2), vote("two", "confirm_resolved", 1.2)],
      now: new Date("2026-09-29T12:00:00Z"),
    });
    expect(result.status).toBe("resolved");
  });

  it("expires temporary obstacles without a recent presence confirmation", (): void => {
    const result = policy.calculate({
      currentStatus: "pending", authorWeight: 1, permanence: "temporary",
      expectedEndAt: new Date("2026-09-20T12:00:00Z"), votes: [],
      now: new Date("2026-09-29T12:00:00Z"),
    });
    expect(result.status).toBe("expired");
  });
});

describe("UserReputation", (): void => {
  it("starts neutral and caps voting influence", (): void => {
    expect(new UserReputation({ userId: "new", positiveEvidence: 0, negativeEvidence: 0, score: 50, version: 1 }).voteWeight).toBe(1);
    expect(new UserReputation({ userId: "expert", positiveEvidence: 100, negativeEvidence: 0, score: 100, version: 1 }).voteWeight).toBe(1.5);
    expect(new UserReputation({ userId: "low", positiveEvidence: 0, negativeEvidence: 100, score: 0, version: 1 }).voteWeight).toBe(0.75);
  });

  it("does not penalize an author when a verified obstacle is later resolved", (): void => {
    expect(new ReputationPolicy().authorOutcome("verified", "resolved")).toBe("none");
  });
});

function vote(id: string, value: ObstacleVote["value"], weightAtCast: number): ObstacleVote {
  const date = new Date("2026-09-29T10:00:00Z");
  return { id, obstacleId: "obstacle", userId: id, value, observedAt: date, weightAtCast, createdAt: date, updatedAt: date };
}

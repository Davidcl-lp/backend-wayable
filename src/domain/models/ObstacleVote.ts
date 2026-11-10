export const obstacleVoteValues = [
  "confirm_present",
  "confirm_resolved",
  "reject_inaccurate",
] as const;

export type ObstacleVoteValue = (typeof obstacleVoteValues)[number];

export interface ObstacleVote {
  readonly id: string;
  readonly obstacleId: string;
  readonly userId: string;
  readonly value: ObstacleVoteValue;
  readonly observedAt: Date;
  readonly weightAtCast: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

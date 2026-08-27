import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import {
  ObstacleDirection,
  ObstaclePathSide,
  ObstaclePermanence,
  PhysicalObstacle,
  PhysicalObstacleMeasurements,
  PhysicalObstacleType,
} from "../../domain/models/PhysicalObstacle.js";
import { ObstacleVoteValue } from "../../domain/models/ObstacleVote.js";
import { CommunityLevel } from "../../domain/models/UserReputation.js";

export interface GeographicBounds {
  readonly south: number;
  readonly west: number;
  readonly north: number;
  readonly east: number;
}

export interface ObstacleVoteSummary {
  readonly confirmPresent: number;
  readonly confirmResolved: number;
  readonly rejectInaccurate: number;
  readonly currentUserVote?: ObstacleVoteValue;
}

export interface CommunityObstacleView {
  readonly obstacle: PhysicalObstacle;
  readonly votes: ObstacleVoteSummary;
}

export interface CreatePhysicalObstacleRecord extends PhysicalObstacleMeasurements {
  readonly type: PhysicalObstacleType;
  readonly description: string;
  readonly reportedCoordinate: GeoCoordinate;
  readonly snappedCoordinate: GeoCoordinate;
  readonly locationAccuracyMeters?: number;
  readonly snapDistanceMeters: number;
  readonly osmWayId?: string;
  readonly segmentStartNodeId?: string;
  readonly segmentEndNodeId?: string;
  readonly affectedSide: ObstaclePathSide;
  readonly affectedDirection: ObstacleDirection;
  readonly affectedRadiusMeters: number;
  readonly blocksPassage: boolean;
  readonly canBeBypassed?: boolean;
  readonly permanence: ObstaclePermanence;
  readonly expectedEndAt?: Date;
  readonly observedAt: Date;
  readonly authorId: string;
  readonly authorWeightAtCreation: number;
  readonly evidence?: {
    readonly imageUrl: string;
    readonly mimeType: string;
  };
}

export interface RecordObstacleVote {
  readonly obstacleId: string;
  readonly userId: string;
  readonly value: ObstacleVoteValue;
  readonly observedAt: Date;
}

export interface RevisePhysicalObstacleRecord extends PhysicalObstacleMeasurements {
  readonly obstacleId: string;
  readonly editorId: string;
  readonly type: PhysicalObstacleType;
  readonly description: string;
  readonly affectedSide: ObstaclePathSide;
  readonly affectedDirection: ObstacleDirection;
  readonly affectedRadiusMeters: number;
  readonly blocksPassage: boolean;
  readonly canBeBypassed?: boolean;
  readonly permanence: ObstaclePermanence;
  readonly expectedEndAt?: Date;
}

export interface CommunityProfile {
  readonly userId: string;
  readonly score: number;
  readonly weight: number;
  readonly level: CommunityLevel;
  readonly positiveEvidence: number;
  readonly negativeEvidence: number;
  readonly obstacleCount: number;
  readonly voteCount: number;
}

export interface CommunityRepository {
  createObstacle(record: CreatePhysicalObstacleRecord): Promise<CommunityObstacleView>;
  findObstacleById(
    obstacleId: string,
    currentUserId?: string,
  ): Promise<CommunityObstacleView | null>;
  findObstaclesWithin(
    bounds: GeographicBounds,
    currentUserId?: string,
  ): Promise<readonly CommunityObstacleView[]>;
  findActiveObstaclesWithin(
    bounds: GeographicBounds,
  ): Promise<readonly PhysicalObstacle[]>;
  recordVote(record: RecordObstacleVote): Promise<CommunityObstacleView>;
  reviseObstacle(record: RevisePhysicalObstacleRecord): Promise<CommunityObstacleView>;
  removeVote(
    obstacleId: string,
    userId: string,
  ): Promise<CommunityObstacleView>;
  getCommunityProfile(userId: string): Promise<CommunityProfile>;
}

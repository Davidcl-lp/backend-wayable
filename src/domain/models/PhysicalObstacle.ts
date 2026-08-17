import { GeoCoordinate } from "./GeoCoordinate.js";

export const physicalObstacleTypes = [
  "blocked_passage",
  "narrow_passage",
  "damaged_surface",
  "raised_kerb",
  "unexpected_steps",
  "temporary_works",
  "other_physical_obstacle",
] as const;
export type PhysicalObstacleType = (typeof physicalObstacleTypes)[number];

export const physicalObstacleStatuses = [
  "pending",
  "verified",
  "disputed",
  "resolved",
  "rejected",
  "expired",
] as const;
export type PhysicalObstacleStatus = (typeof physicalObstacleStatuses)[number];

export const obstaclePathSides = [
  "left",
  "right",
  "crossing",
  "whole_width",
  "unknown",
] as const;
export type ObstaclePathSide = (typeof obstaclePathSides)[number];

export const obstacleDirections = ["both", "forward", "reverse"] as const;
export type ObstacleDirection = (typeof obstacleDirections)[number];

export const obstaclePermanenceTypes = [
  "temporary",
  "permanent",
  "unknown",
] as const;
export type ObstaclePermanence = (typeof obstaclePermanenceTypes)[number];

export interface PhysicalObstacleMeasurements {
  readonly minimumClearWidthCentimeters?: number;
  readonly verticalBarrierHeightCentimeters?: number;
  readonly affectedLengthMeters?: number;
  readonly stepCount?: number;
  readonly hasRamp?: boolean;
  readonly hasHandrail?: boolean;
}

export interface PhysicalObstacleData extends PhysicalObstacleMeasurements {
  readonly id: string;
  readonly type: PhysicalObstacleType;
  readonly status: PhysicalObstacleStatus;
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
  readonly confidence: number;
  readonly authorWeightAtCreation: number;
  readonly authorId: string;
  readonly authorDisplayName: string;
  readonly revision: number;
  readonly evidenceImageUrls: readonly string[];
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class PhysicalObstacle {
  public constructor(public readonly data: PhysicalObstacleData) {
    this.requireRange(data.confidence, 0, 1, "Obstacle confidence");
    this.requireNonNegative(data.snapDistanceMeters, "Snap distance");
    this.requireNonNegative(data.affectedRadiusMeters, "Affected radius");
    this.requireOptionalNonNegative(
      data.minimumClearWidthCentimeters,
      "Minimum clear width",
    );
    this.requireOptionalNonNegative(
      data.verticalBarrierHeightCentimeters,
      "Vertical barrier height",
    );
    this.requireOptionalNonNegative(data.affectedLengthMeters, "Affected length");
    this.requireOptionalNonNegative(data.stepCount, "Step count");
    if (data.description.trim().length < 3) {
      throw new RangeError("Obstacle description must contain at least 3 characters.");
    }
    if (data.permanence === "temporary" && data.expectedEndAt === undefined) {
      throw new RangeError("Temporary obstacles require an expected end date.");
    }
    if (
      data.type === "narrow_passage" &&
      data.minimumClearWidthCentimeters === undefined
    ) {
      throw new RangeError("Narrow passages require a minimum clear width.");
    }
    if (
      data.type === "raised_kerb" &&
      data.verticalBarrierHeightCentimeters === undefined
    ) {
      throw new RangeError("Raised kerbs require a height estimate.");
    }
    if (data.type === "unexpected_steps" && data.stepCount === undefined) {
      throw new RangeError("Unexpected steps require a step count.");
    }
  }

  public get isActiveForRouting(): boolean {
    return ["pending", "verified", "disputed"].includes(this.data.status);
  }

  private requireOptionalNonNegative(
    value: number | undefined,
    label: string,
  ): void {
    if (value !== undefined) this.requireNonNegative(value, label);
  }

  private requireNonNegative(value: number, label: string): void {
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(`${label} cannot be negative.`);
    }
  }

  private requireRange(
    value: number,
    minimum: number,
    maximum: number,
    label: string,
  ): void {
    if (!Number.isFinite(value) || value < minimum || value > maximum) {
      throw new RangeError(`${label} must be between ${minimum} and ${maximum}.`);
    }
  }
}

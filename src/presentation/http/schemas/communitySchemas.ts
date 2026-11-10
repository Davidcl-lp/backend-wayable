import { z } from "zod";
import {
  obstacleDirections,
  obstaclePathSides,
  obstaclePermanenceTypes,
  physicalObstacleStatuses,
  physicalObstacleTypes,
} from "../../../domain/models/PhysicalObstacle.js";
import { obstacleVoteValues } from "../../../domain/models/ObstacleVote.js";

const latitude = z.number().finite().min(-90).max(90);
const longitude = z.number().finite().min(-180).max(180);
const optionalNonNegative = z.number().finite().nonnegative().optional();

export const obstacleLocationCandidateRequestSchema = z.object({
  latitude,
  longitude,
});

export const createPhysicalObstacleSchema = z
  .object({
    type: z.enum(physicalObstacleTypes),
    description: z.string().trim().min(3).max(500),
    reportedLatitude: latitude,
    reportedLongitude: longitude,
    snappedLatitude: latitude,
    snappedLongitude: longitude,
    locationAccuracyMeters: optionalNonNegative,
    snapDistanceMeters: z.number().finite().nonnegative().max(100),
    osmWayId: z.string().min(1).max(100).optional(),
    segmentStartNodeId: z.string().min(1).max(100).optional(),
    segmentEndNodeId: z.string().min(1).max(100).optional(),
    affectedSide: z.enum(obstaclePathSides),
    affectedDirection: z.enum(obstacleDirections),
    affectedRadiusMeters: z.number().finite().min(1).max(100).default(3),
    blocksPassage: z.boolean(),
    canBeBypassed: z.boolean().optional(),
    minimumClearWidthCentimeters: z.number().int().min(0).max(1_000).optional(),
    verticalBarrierHeightCentimeters: z.number().int().min(0).max(500).optional(),
    affectedLengthMeters: z.number().finite().min(0).max(10_000).optional(),
    stepCount: z.number().int().min(0).max(1_000).optional(),
    hasRamp: z.boolean().optional(),
    hasHandrail: z.boolean().optional(),
    permanence: z.enum(obstaclePermanenceTypes),
    expectedEndAt: z.iso.datetime().optional(),
    observedAt: z.iso.datetime(),
    evidence: z
      .object({ imageUrl: z.string().url(), mimeType: z.string().min(1).max(100) })
      .optional(),
  })
  .superRefine((value, context): void => {
    if (value.permanence === "temporary" && value.expectedEndAt === undefined) {
      context.addIssue({ code: "custom", path: ["expectedEndAt"], message: "Temporary obstacles require an expected end date." });
    }
    if (value.type === "narrow_passage" && value.minimumClearWidthCentimeters === undefined) {
      context.addIssue({ code: "custom", path: ["minimumClearWidthCentimeters"], message: "A width is required for narrow passages." });
    }
    if (value.type === "raised_kerb" && value.verticalBarrierHeightCentimeters === undefined) {
      context.addIssue({ code: "custom", path: ["verticalBarrierHeightCentimeters"], message: "A height is required for raised kerbs." });
    }
    if (value.type === "unexpected_steps" && value.stepCount === undefined) {
      context.addIssue({ code: "custom", path: ["stepCount"], message: "A step count is required." });
    }
  });

export const obstacleBoundsQuerySchema = z.object({
  south: z.coerce.number().finite().min(-90).max(90),
  west: z.coerce.number().finite().min(-180).max(180),
  north: z.coerce.number().finite().min(-90).max(90),
  east: z.coerce.number().finite().min(-180).max(180),
});

export const obstacleVoteSchema = z.object({
  value: z.enum(obstacleVoteValues),
  observedAt: z.iso.datetime(),
});

export const revisePhysicalObstacleSchema = z.object({
  type: z.enum(physicalObstacleTypes),
  description: z.string().trim().min(3).max(500),
  affectedSide: z.enum(obstaclePathSides),
  affectedDirection: z.enum(obstacleDirections),
  affectedRadiusMeters: z.number().finite().min(1).max(100),
  blocksPassage: z.boolean(),
  canBeBypassed: z.boolean().optional(),
  minimumClearWidthCentimeters: z.number().int().min(0).max(1_000).optional(),
  verticalBarrierHeightCentimeters: z.number().int().min(0).max(500).optional(),
  affectedLengthMeters: z.number().finite().min(0).max(10_000).optional(),
  stepCount: z.number().int().min(0).max(1_000).optional(),
  hasRamp: z.boolean().optional(),
  hasHandrail: z.boolean().optional(),
  permanence: z.enum(obstaclePermanenceTypes),
  expectedEndAt: z.iso.datetime().optional(),
});

export const obstacleResponseSchema = z.object({
  id: z.string(),
  type: z.enum(physicalObstacleTypes),
  status: z.enum(physicalObstacleStatuses),
  description: z.string(),
  reportedCoordinate: z.tuple([latitude, longitude]),
  snappedCoordinate: z.tuple([latitude, longitude]),
  locationAccuracyMeters: z.number().optional(),
  snapDistanceMeters: z.number(),
  osmWayId: z.string().optional(),
  segmentStartNodeId: z.string().optional(),
  segmentEndNodeId: z.string().optional(),
  affectedSide: z.enum(obstaclePathSides),
  affectedDirection: z.enum(obstacleDirections),
  affectedRadiusMeters: z.number(),
  blocksPassage: z.boolean(),
  canBeBypassed: z.boolean().optional(),
  minimumClearWidthCentimeters: z.number().optional(),
  verticalBarrierHeightCentimeters: z.number().optional(),
  affectedLengthMeters: z.number().optional(),
  stepCount: z.number().optional(),
  hasRamp: z.boolean().optional(),
  hasHandrail: z.boolean().optional(),
  permanence: z.enum(obstaclePermanenceTypes),
  expectedEndAt: z.string().optional(),
  observedAt: z.string(),
  confidence: z.number().min(0).max(1),
  authorId: z.string(),
  authorDisplayName: z.string(),
  evidenceImageUrls: z.array(z.string().url()),
  votes: z.object({
    confirmPresent: z.number().int().nonnegative(),
    confirmResolved: z.number().int().nonnegative(),
    rejectInaccurate: z.number().int().nonnegative(),
    currentUserVote: z.enum(obstacleVoteValues).optional(),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type CreatePhysicalObstacleBody = z.infer<typeof createPhysicalObstacleSchema>;
export type ObstacleVoteBody = z.infer<typeof obstacleVoteSchema>;
export type ObstacleResponse = z.infer<typeof obstacleResponseSchema>;

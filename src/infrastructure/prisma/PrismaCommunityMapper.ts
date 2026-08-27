import {
  ObstacleDirection as PrismaObstacleDirection,
  ObstaclePathSide as PrismaObstaclePathSide,
  ObstaclePermanence as PrismaObstaclePermanence,
  ObstacleVoteValue as PrismaObstacleVoteValue,
  PhysicalObstacleStatus as PrismaPhysicalObstacleStatus,
  PhysicalObstacleType as PrismaPhysicalObstacleType,
} from "@prisma/client";
import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import {
  ObstacleDirection,
  ObstaclePathSide,
  ObstaclePermanence,
  PhysicalObstacle,
  PhysicalObstacleStatus,
  PhysicalObstacleType,
} from "../../domain/models/PhysicalObstacle.js";
import { ObstacleVoteValue } from "../../domain/models/ObstacleVote.js";

export class PrismaCommunityMapper {
  public toDomain(record: {
    readonly id: string;
    readonly type: PrismaPhysicalObstacleType;
    readonly status: PrismaPhysicalObstacleStatus;
    readonly description: string;
    readonly reportedLatitude: number;
    readonly reportedLongitude: number;
    readonly snappedLatitude: number;
    readonly snappedLongitude: number;
    readonly locationAccuracyMeters: number | null;
    readonly snapDistanceMeters: number;
    readonly osmWayId: string | null;
    readonly segmentStartNodeId: string | null;
    readonly segmentEndNodeId: string | null;
    readonly affectedSide: PrismaObstaclePathSide;
    readonly affectedDirection: PrismaObstacleDirection;
    readonly affectedRadiusMeters: number;
    readonly blocksPassage: boolean;
    readonly canBeBypassed: boolean | null;
    readonly minimumClearWidthCentimeters: number | null;
    readonly verticalBarrierHeightCentimeters: number | null;
    readonly affectedLengthMeters: number | null;
    readonly stepCount: number | null;
    readonly hasRamp: boolean | null;
    readonly hasHandrail: boolean | null;
    readonly permanence: PrismaObstaclePermanence;
    readonly expectedEndAt: Date | null;
    readonly observedAt: Date;
    readonly confidence: number;
    readonly authorWeightAtCreation: number;
    readonly authorId: string;
    readonly revision: number;
    readonly createdAt: Date;
    readonly updatedAt: Date;
    readonly author: { readonly displayName: string };
    readonly evidence: readonly { readonly imageUrl: string }[];
  }): PhysicalObstacle {
    return new PhysicalObstacle({
      id: record.id,
      type: record.type.toLowerCase() as PhysicalObstacleType,
      status: record.status.toLowerCase() as PhysicalObstacleStatus,
      description: record.description,
      reportedCoordinate: new GeoCoordinate(record.reportedLatitude, record.reportedLongitude),
      snappedCoordinate: new GeoCoordinate(record.snappedLatitude, record.snappedLongitude),
      ...(record.locationAccuracyMeters === null ? {} : { locationAccuracyMeters: record.locationAccuracyMeters }),
      snapDistanceMeters: record.snapDistanceMeters,
      ...(record.osmWayId === null ? {} : { osmWayId: record.osmWayId }),
      ...(record.segmentStartNodeId === null ? {} : { segmentStartNodeId: record.segmentStartNodeId }),
      ...(record.segmentEndNodeId === null ? {} : { segmentEndNodeId: record.segmentEndNodeId }),
      affectedSide: record.affectedSide.toLowerCase() as ObstaclePathSide,
      affectedDirection: record.affectedDirection.toLowerCase() as ObstacleDirection,
      affectedRadiusMeters: record.affectedRadiusMeters,
      blocksPassage: record.blocksPassage,
      ...(record.canBeBypassed === null ? {} : { canBeBypassed: record.canBeBypassed }),
      ...(record.minimumClearWidthCentimeters === null ? {} : { minimumClearWidthCentimeters: record.minimumClearWidthCentimeters }),
      ...(record.verticalBarrierHeightCentimeters === null ? {} : { verticalBarrierHeightCentimeters: record.verticalBarrierHeightCentimeters }),
      ...(record.affectedLengthMeters === null ? {} : { affectedLengthMeters: record.affectedLengthMeters }),
      ...(record.stepCount === null ? {} : { stepCount: record.stepCount }),
      ...(record.hasRamp === null ? {} : { hasRamp: record.hasRamp }),
      ...(record.hasHandrail === null ? {} : { hasHandrail: record.hasHandrail }),
      permanence: record.permanence.toLowerCase() as ObstaclePermanence,
      ...(record.expectedEndAt === null ? {} : { expectedEndAt: record.expectedEndAt }),
      observedAt: record.observedAt,
      confidence: record.confidence,
      authorWeightAtCreation: record.authorWeightAtCreation,
      authorId: record.authorId,
      authorDisplayName: record.author.displayName,
      revision: record.revision,
      evidenceImageUrls: record.evidence.map((item): string => item.imageUrl),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  public toPrismaType(value: PhysicalObstacleType): PrismaPhysicalObstacleType {
    return value.toUpperCase() as PrismaPhysicalObstacleType;
  }
  public toPrismaSide(value: ObstaclePathSide): PrismaObstaclePathSide {
    return value.toUpperCase() as PrismaObstaclePathSide;
  }
  public toPrismaDirection(value: ObstacleDirection): PrismaObstacleDirection {
    return value.toUpperCase() as PrismaObstacleDirection;
  }
  public toPrismaPermanence(value: ObstaclePermanence): PrismaObstaclePermanence {
    return value.toUpperCase() as PrismaObstaclePermanence;
  }
  public toPrismaVote(value: ObstacleVoteValue): PrismaObstacleVoteValue {
    return value.toUpperCase() as PrismaObstacleVoteValue;
  }
  public fromPrismaVote(value: PrismaObstacleVoteValue): ObstacleVoteValue {
    return value.toLowerCase() as ObstacleVoteValue;
  }
}

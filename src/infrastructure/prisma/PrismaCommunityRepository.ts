import {
  ObstacleVoteValue as PrismaObstacleVoteValue,
  PhysicalObstacleStatus as PrismaPhysicalObstacleStatus,
  Prisma,
  PrismaClient,
  ReputationEventType,
} from "@prisma/client";
import {
  CommunityObstacleView,
  CommunityProfile,
  CommunityRepository,
  CreatePhysicalObstacleRecord,
  GeographicBounds,
  ObstacleVoteSummary,
  RecordObstacleVote,
  RevisePhysicalObstacleRecord,
} from "../../application/repositories/CommunityRepository.js";
import { CommunityResourceNotFoundError } from "../../application/errors/CommunityErrors.js";
import { ObstacleVote } from "../../domain/models/ObstacleVote.js";
import { PhysicalObstacle } from "../../domain/models/PhysicalObstacle.js";
import { UserReputation } from "../../domain/models/UserReputation.js";
import { ObstacleConsensusPolicy } from "../../domain/services/community/ObstacleConsensusPolicy.js";
import { ReputationPolicy, ReputationOutcome } from "../../domain/services/community/ReputationPolicy.js";
import { PrismaCommunityMapper } from "./PrismaCommunityMapper.js";

const obstacleInclude = {
  author: { select: { displayName: true } },
  evidence: { select: { imageUrl: true } },
  votes: true,
} satisfies Prisma.PhysicalObstacleInclude;

type ObstacleRecord = Prisma.PhysicalObstacleGetPayload<{
  include: typeof obstacleInclude;
}>;

export class PrismaCommunityRepository implements CommunityRepository {
  public constructor(
    private readonly prismaClient: PrismaClient,
    private readonly mapper: PrismaCommunityMapper,
    private readonly consensusPolicy: ObstacleConsensusPolicy,
    private readonly reputationPolicy: ReputationPolicy,
  ) {}

  public async createObstacle(
    record: CreatePhysicalObstacleRecord,
  ): Promise<CommunityObstacleView> {
    const obstacle = await this.prismaClient.physicalObstacle.create({
      data: {
        type: this.mapper.toPrismaType(record.type),
        description: record.description.trim(),
        reportedLatitude: record.reportedCoordinate.latitude,
        reportedLongitude: record.reportedCoordinate.longitude,
        snappedLatitude: record.snappedCoordinate.latitude,
        snappedLongitude: record.snappedCoordinate.longitude,
        ...(record.locationAccuracyMeters === undefined ? {} : { locationAccuracyMeters: record.locationAccuracyMeters }),
        snapDistanceMeters: record.snapDistanceMeters,
        ...(record.osmWayId === undefined ? {} : { osmWayId: record.osmWayId }),
        ...(record.segmentStartNodeId === undefined ? {} : { segmentStartNodeId: record.segmentStartNodeId }),
        ...(record.segmentEndNodeId === undefined ? {} : { segmentEndNodeId: record.segmentEndNodeId }),
        affectedSide: this.mapper.toPrismaSide(record.affectedSide),
        affectedDirection: this.mapper.toPrismaDirection(record.affectedDirection),
        affectedRadiusMeters: record.affectedRadiusMeters,
        blocksPassage: record.blocksPassage,
        ...(record.canBeBypassed === undefined ? {} : { canBeBypassed: record.canBeBypassed }),
        ...(record.minimumClearWidthCentimeters === undefined ? {} : { minimumClearWidthCentimeters: record.minimumClearWidthCentimeters }),
        ...(record.verticalBarrierHeightCentimeters === undefined ? {} : { verticalBarrierHeightCentimeters: record.verticalBarrierHeightCentimeters }),
        ...(record.affectedLengthMeters === undefined ? {} : { affectedLengthMeters: record.affectedLengthMeters }),
        ...(record.stepCount === undefined ? {} : { stepCount: record.stepCount }),
        ...(record.hasRamp === undefined ? {} : { hasRamp: record.hasRamp }),
        ...(record.hasHandrail === undefined ? {} : { hasHandrail: record.hasHandrail }),
        permanence: this.mapper.toPrismaPermanence(record.permanence),
        ...(record.expectedEndAt === undefined ? {} : { expectedEndAt: record.expectedEndAt }),
        observedAt: record.observedAt,
        authorWeightAtCreation: record.authorWeightAtCreation,
        authorId: record.authorId,
        ...(record.evidence === undefined
          ? {}
          : { evidence: { create: record.evidence } }),
      },
      include: obstacleInclude,
    });
    return this.toView(obstacle, record.authorId);
  }

  public async findObstacleById(
    obstacleId: string,
    currentUserId?: string,
  ): Promise<CommunityObstacleView | null> {
    const obstacle = await this.prismaClient.physicalObstacle.findUnique({
      where: { id: obstacleId },
      include: obstacleInclude,
    });
    return obstacle === null ? null : this.toView(obstacle, currentUserId);
  }

  public async findObstaclesWithin(
    bounds: GeographicBounds,
    currentUserId?: string,
  ): Promise<readonly CommunityObstacleView[]> {
    const obstacles = await this.prismaClient.physicalObstacle.findMany({
      where: {
        snappedLatitude: { gte: bounds.south, lte: bounds.north },
        snappedLongitude: { gte: bounds.west, lte: bounds.east },
      },
      include: obstacleInclude,
      orderBy: { updatedAt: "desc" },
      take: 500,
    });
    return obstacles.map((obstacle): CommunityObstacleView => this.toView(obstacle, currentUserId));
  }

  public async findActiveObstaclesWithin(
    bounds: GeographicBounds,
  ): Promise<readonly PhysicalObstacle[]> {
    const obstacles = await this.prismaClient.physicalObstacle.findMany({
      where: {
        status: { in: ["PENDING", "VERIFIED", "DISPUTED"] },
        snappedLatitude: { gte: bounds.south, lte: bounds.north },
        snappedLongitude: { gte: bounds.west, lte: bounds.east },
        OR: [{ expectedEndAt: null }, { expectedEndAt: { gt: new Date() } }],
      },
      include: obstacleInclude,
      take: 1_000,
    });
    return obstacles.map((obstacle): PhysicalObstacle => this.mapper.toDomain(obstacle));
  }

  public async recordVote(record: RecordObstacleVote): Promise<CommunityObstacleView> {
    return this.prismaClient.$transaction(async (transaction): Promise<CommunityObstacleView> => {
      const existingObstacle = await transaction.physicalObstacle.findUnique({
        where: { id: record.obstacleId },
        include: obstacleInclude,
      });
      if (existingObstacle === null) throw new CommunityResourceNotFoundError();
      const reputation = await this.getOrCreateReputation(transaction, record.userId);
      const vote = await transaction.obstacleVote.upsert({
        where: { obstacleId_userId: { obstacleId: record.obstacleId, userId: record.userId } },
        create: {
          obstacleId: record.obstacleId,
          userId: record.userId,
          value: this.mapper.toPrismaVote(record.value),
          observedAt: record.observedAt,
          weightAtCast: reputation.voteWeight,
        },
        update: {
          value: this.mapper.toPrismaVote(record.value),
          observedAt: record.observedAt,
          weightAtCast: reputation.voteWeight,
        },
      });
      const votes = await transaction.obstacleVote.findMany({ where: { obstacleId: record.obstacleId } });
      const consensus = this.consensusPolicy.calculate({
        currentStatus: existingObstacle.status.toLowerCase() as PhysicalObstacle["data"]["status"],
        authorWeight: existingObstacle.authorWeightAtCreation,
        permanence: existingObstacle.permanence.toLowerCase() as PhysicalObstacle["data"]["permanence"],
        ...(existingObstacle.expectedEndAt === null ? {} : { expectedEndAt: existingObstacle.expectedEndAt }),
        votes: votes.map((item): ObstacleVote => this.toDomainVote(item)),
        now: new Date(),
      });
      const nextStatus = consensus.status.toUpperCase() as PrismaPhysicalObstacleStatus;
      if (nextStatus !== existingObstacle.status) {
        await transaction.obstacleStatusTransition.create({
          data: {
            previousStatus: existingObstacle.status,
            nextStatus,
            reason: consensus.reason,
            obstacleId: record.obstacleId,
          },
        });
      }
      await transaction.physicalObstacle.update({
        where: { id: record.obstacleId },
        data: { status: nextStatus, confidence: consensus.confidence },
      });
      await this.applyReputationForStableConsensus(
        transaction,
        existingObstacle,
        votes,
        consensus.status,
      );
      const updated = await transaction.physicalObstacle.findUniqueOrThrow({
        where: { id: record.obstacleId },
        include: obstacleInclude,
      });
      void vote;
      return this.toView(updated, record.userId);
    });
  }

  public async reviseObstacle(record: RevisePhysicalObstacleRecord): Promise<CommunityObstacleView> {
    return this.prismaClient.$transaction(async (transaction): Promise<CommunityObstacleView> => {
      const current = await transaction.physicalObstacle.findUnique({
        where: { id: record.obstacleId },
        include: obstacleInclude,
      });
      if (current === null) throw new CommunityResourceNotFoundError();
      const snapshot = JSON.parse(JSON.stringify({
        type: current.type,
        status: current.status,
        description: current.description,
        affectedSide: current.affectedSide,
        affectedDirection: current.affectedDirection,
        affectedRadiusMeters: current.affectedRadiusMeters,
        blocksPassage: current.blocksPassage,
        canBeBypassed: current.canBeBypassed,
        minimumClearWidthCentimeters: current.minimumClearWidthCentimeters,
        verticalBarrierHeightCentimeters: current.verticalBarrierHeightCentimeters,
        affectedLengthMeters: current.affectedLengthMeters,
        stepCount: current.stepCount,
        hasRamp: current.hasRamp,
        hasHandrail: current.hasHandrail,
        permanence: current.permanence,
        expectedEndAt: current.expectedEndAt,
        confidence: current.confidence,
      })) as Prisma.InputJsonValue;
      await transaction.obstacleRevision.create({
        data: {
          revision: current.revision,
          snapshot,
          obstacleId: current.id,
          editorId: record.editorId,
        },
      });
      await transaction.obstacleVote.deleteMany({ where: { obstacleId: current.id } });
      if (current.status !== "PENDING") {
        await transaction.obstacleStatusTransition.create({
          data: {
            previousStatus: current.status,
            nextStatus: "PENDING",
            reason: "The author revised material obstacle details.",
            obstacleId: current.id,
          },
        });
      }
      return this.toView(await transaction.physicalObstacle.update({
        where: { id: current.id },
        data: {
          type: this.mapper.toPrismaType(record.type),
          description: record.description.trim(),
          affectedSide: this.mapper.toPrismaSide(record.affectedSide),
          affectedDirection: this.mapper.toPrismaDirection(record.affectedDirection),
          affectedRadiusMeters: record.affectedRadiusMeters,
          blocksPassage: record.blocksPassage,
          canBeBypassed: record.canBeBypassed ?? null,
          minimumClearWidthCentimeters: record.minimumClearWidthCentimeters ?? null,
          verticalBarrierHeightCentimeters: record.verticalBarrierHeightCentimeters ?? null,
          affectedLengthMeters: record.affectedLengthMeters ?? null,
          stepCount: record.stepCount ?? null,
          hasRamp: record.hasRamp ?? null,
          hasHandrail: record.hasHandrail ?? null,
          permanence: this.mapper.toPrismaPermanence(record.permanence),
          expectedEndAt: record.expectedEndAt ?? null,
          status: "PENDING",
          confidence: 0.5,
          revision: { increment: 1 },
        },
        include: obstacleInclude,
      }), record.editorId);
    });
  }

  public async removeVote(
    obstacleId: string,
    userId: string,
  ): Promise<CommunityObstacleView> {
    return this.prismaClient.$transaction(async (transaction): Promise<CommunityObstacleView> => {
      const obstacle = await transaction.physicalObstacle.findUnique({
        where: { id: obstacleId }, include: obstacleInclude,
      });
      if (obstacle === null) throw new CommunityResourceNotFoundError();
      await transaction.obstacleVote.deleteMany({ where: { obstacleId, userId } });
      const votes = await transaction.obstacleVote.findMany({ where: { obstacleId } });
      const consensus = this.consensusPolicy.calculate({
        currentStatus: obstacle.status.toLowerCase() as PhysicalObstacle["data"]["status"],
        authorWeight: obstacle.authorWeightAtCreation,
        permanence: obstacle.permanence.toLowerCase() as PhysicalObstacle["data"]["permanence"],
        ...(obstacle.expectedEndAt === null ? {} : { expectedEndAt: obstacle.expectedEndAt }),
        votes: votes.map((vote): ObstacleVote => this.toDomainVote(vote)),
        now: new Date(),
      });
      const nextStatus = consensus.status.toUpperCase() as PrismaPhysicalObstacleStatus;
      if (nextStatus !== obstacle.status) {
        await transaction.obstacleStatusTransition.create({
          data: {
            previousStatus: obstacle.status,
            nextStatus,
            reason: `Vote removed: ${consensus.reason}`,
            obstacleId,
          },
        });
      }
      await transaction.physicalObstacle.update({
        where: { id: obstacleId },
        data: { status: nextStatus, confidence: consensus.confidence },
      });
      const updated = await transaction.physicalObstacle.findUniqueOrThrow({
        where: { id: obstacleId }, include: obstacleInclude,
      });
      return this.toView(updated, userId);
    });
  }

  public async getCommunityProfile(userId: string): Promise<CommunityProfile> {
    const [reputationRecord, obstacleCount, voteCount] = await Promise.all([
      this.prismaClient.userReputation.upsert({
        where: { userId }, create: { userId }, update: {},
      }),
      this.prismaClient.physicalObstacle.count({ where: { authorId: userId } }),
      this.prismaClient.obstacleVote.count({ where: { userId } }),
    ]);
    const reputation = new UserReputation(reputationRecord);
    return {
      userId,
      score: reputation.data.score,
      weight: reputation.voteWeight,
      level: reputation.level,
      positiveEvidence: reputation.data.positiveEvidence,
      negativeEvidence: reputation.data.negativeEvidence,
      obstacleCount,
      voteCount,
    };
  }

  private toView(record: ObstacleRecord, currentUserId?: string): CommunityObstacleView {
    const summary: ObstacleVoteSummary = {
      confirmPresent: record.votes.filter((vote): boolean => vote.value === "CONFIRM_PRESENT").length,
      confirmResolved: record.votes.filter((vote): boolean => vote.value === "CONFIRM_RESOLVED").length,
      rejectInaccurate: record.votes.filter((vote): boolean => vote.value === "REJECT_INACCURATE").length,
      ...(currentUserId === undefined
        ? {}
        : this.currentVote(record.votes, currentUserId)),
    };
    return { obstacle: this.mapper.toDomain(record), votes: summary };
  }

  private currentVote(
    votes: readonly { readonly userId: string; readonly value: PrismaObstacleVoteValue }[],
    userId: string,
  ): Pick<ObstacleVoteSummary, "currentUserVote"> | Record<string, never> {
    const vote = votes.find((item): boolean => item.userId === userId);
    return vote === undefined ? {} : { currentUserVote: this.mapper.fromPrismaVote(vote.value) };
  }

  private toDomainVote(vote: {
    readonly id: string;
    readonly obstacleId: string;
    readonly userId: string;
    readonly value: PrismaObstacleVoteValue;
    readonly observedAt: Date;
    readonly weightAtCast: number;
    readonly createdAt: Date;
    readonly updatedAt: Date;
  }): ObstacleVote {
    return { ...vote, value: this.mapper.fromPrismaVote(vote.value) };
  }

  private async getOrCreateReputation(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<UserReputation> {
    const record = await transaction.userReputation.upsert({
      where: { userId }, create: { userId }, update: {},
    });
    return new UserReputation(record);
  }

  private async applyReputationForStableConsensus(
    transaction: Prisma.TransactionClient,
    obstacle: ObstacleRecord,
    votes: readonly ObstacleRecord["votes"][number][],
    status: PhysicalObstacle["data"]["status"],
  ): Promise<void> {
    if (!["verified", "rejected", "resolved"].includes(status)) return;
    const authorOutcome = this.reputationPolicy.authorOutcome(
      obstacle.status.toLowerCase() as PhysicalObstacle["data"]["status"],
      status,
    );
    await this.applyReputationOutcome(
      transaction,
      obstacle.authorId,
      obstacle.id,
      `author:${obstacle.id}:${status}`,
      authorOutcome,
      status === "verified" ? "REPORT_VERIFIED" : "REPORT_REJECTED",
    );
    for (const vote of votes) {
      const outcome = this.reputationPolicy.voterOutcome(
        this.mapper.fromPrismaVote(vote.value),
        status,
      );
      await this.applyReputationOutcome(
        transaction,
        vote.userId,
        obstacle.id,
        `vote:${vote.id}:${status}`,
        outcome,
        outcome === "positive" ? "VOTE_ALIGNED" : "VOTE_MISALIGNED",
      );
    }
  }

  private async applyReputationOutcome(
    transaction: Prisma.TransactionClient,
    userId: string,
    obstacleId: string,
    deduplicationKey: string,
    outcome: ReputationOutcome,
    eventType: ReputationEventType,
  ): Promise<void> {
    if (outcome === "none") return;
    const existing = await transaction.reputationEvent.findUnique({ where: { deduplicationKey } });
    if (existing !== null) return;
    const current = await transaction.userReputation.upsert({
      where: { userId }, create: { userId }, update: {},
    });
    const positiveDelta = outcome === "positive" ? 1 : 0;
    const negativeDelta = outcome === "negative" ? 1 : 0;
    const positiveEvidence = current.positiveEvidence + positiveDelta;
    const negativeEvidence = current.negativeEvidence + negativeDelta;
    await transaction.reputationEvent.create({
      data: {
        deduplicationKey,
        type: eventType,
        positiveEvidenceDelta: positiveDelta,
        negativeEvidenceDelta: negativeDelta,
        userId,
        obstacleId,
      },
    });
    await transaction.userReputation.update({
      where: { userId },
      data: {
        positiveEvidence,
        negativeEvidence,
        score: UserReputation.calculateScore(positiveEvidence, negativeEvidence),
        version: { increment: 1 },
      },
    });
  }
}

import { NextFunction, Request, Response } from "express";
import { GeoCoordinate } from "../../../domain/models/GeoCoordinate.js";
import { CommunityObstacleView } from "../../../application/repositories/CommunityRepository.js";
import { CreatePhysicalObstacleService } from "../../../application/services/community/CreatePhysicalObstacleService.js";
import { FindObstacleLocationCandidatesService } from "../../../application/services/community/FindObstacleLocationCandidatesService.js";
import {
  GetCommunityObstacleService,
  GetCommunityProfileService,
  ListCommunityObstaclesService,
} from "../../../application/services/community/CommunityQueryServices.js";
import {
  RemovePhysicalObstacleVoteService,
  VotePhysicalObstacleService,
} from "../../../application/services/community/ObstacleVoteServices.js";
import { StoreObstacleEvidenceService } from "../../../application/services/community/StoreObstacleEvidenceService.js";
import { RevisePhysicalObstacleService } from "../../../application/services/community/RevisePhysicalObstacleService.js";
import {
  createPhysicalObstacleSchema,
  obstacleBoundsQuerySchema,
  obstacleLocationCandidateRequestSchema,
  obstacleResponseSchema,
  obstacleVoteSchema,
  revisePhysicalObstacleSchema,
  ObstacleResponse,
} from "../schemas/communitySchemas.js";
import { InvalidCommunityRequestError } from "../../../application/errors/CommunityErrors.js";

export class CommunityController {
  public constructor(
    private readonly createObstacleService: CreatePhysicalObstacleService,
    private readonly reviseObstacleService: RevisePhysicalObstacleService,
    private readonly findLocationCandidatesService: FindObstacleLocationCandidatesService,
    private readonly listObstaclesService: ListCommunityObstaclesService,
    private readonly getObstacleService: GetCommunityObstacleService,
    private readonly voteObstacleService: VotePhysicalObstacleService,
    private readonly removeVoteService: RemovePhysicalObstacleVoteService,
    private readonly getCommunityProfileService: GetCommunityProfileService,
    private readonly storeEvidenceService: StoreObstacleEvidenceService,
  ) {}

  public findLocationCandidates = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body = obstacleLocationCandidateRequestSchema.parse(request.body);
      const candidates = await this.findLocationCandidatesService.execute(
        new GeoCoordinate(body.latitude, body.longitude),
      );
      response.status(200).json(
        candidates.map((candidate) => ({
          ...candidate,
          snappedCoordinate: candidate.snappedCoordinate.toTuple(),
        })),
      );
    } catch (error: unknown) { next(error); }
  };

  public createObstacle = async (
    request: Request,
    response: Response<ObstacleResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body = createPhysicalObstacleSchema.parse(request.body);
      const authorId = this.requireUserId(request);
      const view = await this.createObstacleService.execute({
        type: body.type,
        description: body.description,
        reportedCoordinate: new GeoCoordinate(body.reportedLatitude, body.reportedLongitude),
        snappedCoordinate: new GeoCoordinate(body.snappedLatitude, body.snappedLongitude),
        ...(body.locationAccuracyMeters === undefined ? {} : { locationAccuracyMeters: body.locationAccuracyMeters }),
        snapDistanceMeters: body.snapDistanceMeters,
        ...(body.osmWayId === undefined ? {} : { osmWayId: body.osmWayId }),
        ...(body.segmentStartNodeId === undefined ? {} : { segmentStartNodeId: body.segmentStartNodeId }),
        ...(body.segmentEndNodeId === undefined ? {} : { segmentEndNodeId: body.segmentEndNodeId }),
        affectedSide: body.affectedSide,
        affectedDirection: body.affectedDirection,
        affectedRadiusMeters: body.affectedRadiusMeters,
        blocksPassage: body.blocksPassage,
        ...(body.canBeBypassed === undefined ? {} : { canBeBypassed: body.canBeBypassed }),
        ...(body.minimumClearWidthCentimeters === undefined ? {} : { minimumClearWidthCentimeters: body.minimumClearWidthCentimeters }),
        ...(body.verticalBarrierHeightCentimeters === undefined ? {} : { verticalBarrierHeightCentimeters: body.verticalBarrierHeightCentimeters }),
        ...(body.affectedLengthMeters === undefined ? {} : { affectedLengthMeters: body.affectedLengthMeters }),
        ...(body.stepCount === undefined ? {} : { stepCount: body.stepCount }),
        ...(body.hasRamp === undefined ? {} : { hasRamp: body.hasRamp }),
        ...(body.hasHandrail === undefined ? {} : { hasHandrail: body.hasHandrail }),
        permanence: body.permanence,
        ...(body.expectedEndAt === undefined ? {} : { expectedEndAt: new Date(body.expectedEndAt) }),
        observedAt: new Date(body.observedAt),
        authorId,
        ...(body.evidence === undefined ? {} : { evidence: body.evidence }),
      });
      response.status(201).json(this.serialize(view));
    } catch (error: unknown) { next(error); }
  };

  public listObstacles = async (request: Request, response: Response<readonly ObstacleResponse[]>, next: NextFunction): Promise<void> => {
    try {
      const bounds = obstacleBoundsQuerySchema.parse(request.query);
      const views = await this.listObstaclesService.execute(bounds);
      response.status(200).json(views.map((view): ObstacleResponse => this.serialize(view)));
    } catch (error: unknown) { next(error); }
  };

  public reviseObstacle = async (request: Request, response: Response<ObstacleResponse>, next: NextFunction): Promise<void> => {
    try {
      const body = revisePhysicalObstacleSchema.parse(request.body);
      const view = await this.reviseObstacleService.execute({
        obstacleId: String(request.params.id),
        editorId: this.requireUserId(request),
        type: body.type,
        description: body.description,
        affectedSide: body.affectedSide,
        affectedDirection: body.affectedDirection,
        affectedRadiusMeters: body.affectedRadiusMeters,
        blocksPassage: body.blocksPassage,
        ...(body.canBeBypassed === undefined ? {} : { canBeBypassed: body.canBeBypassed }),
        ...(body.minimumClearWidthCentimeters === undefined ? {} : { minimumClearWidthCentimeters: body.minimumClearWidthCentimeters }),
        ...(body.verticalBarrierHeightCentimeters === undefined ? {} : { verticalBarrierHeightCentimeters: body.verticalBarrierHeightCentimeters }),
        ...(body.affectedLengthMeters === undefined ? {} : { affectedLengthMeters: body.affectedLengthMeters }),
        ...(body.stepCount === undefined ? {} : { stepCount: body.stepCount }),
        ...(body.hasRamp === undefined ? {} : { hasRamp: body.hasRamp }),
        ...(body.hasHandrail === undefined ? {} : { hasHandrail: body.hasHandrail }),
        permanence: body.permanence,
        ...(body.expectedEndAt === undefined ? {} : { expectedEndAt: new Date(body.expectedEndAt) }),
      });
      response.status(200).json(this.serialize(view));
    } catch (error: unknown) { next(error); }
  };

  public getObstacle = async (request: Request, response: Response<ObstacleResponse>, next: NextFunction): Promise<void> => {
    try {
      const view = await this.getObstacleService.execute(String(request.params.id));
      response.status(200).json(this.serialize(view));
    } catch (error: unknown) { next(error); }
  };

  public voteObstacle = async (request: Request, response: Response<ObstacleResponse>, next: NextFunction): Promise<void> => {
    try {
      const body = obstacleVoteSchema.parse(request.body);
      const view = await this.voteObstacleService.execute({
        obstacleId: String(request.params.id),
        userId: this.requireUserId(request),
        value: body.value,
        observedAt: new Date(body.observedAt),
      });
      response.status(200).json(this.serialize(view));
    } catch (error: unknown) { next(error); }
  };

  public removeVote = async (request: Request, response: Response<ObstacleResponse>, next: NextFunction): Promise<void> => {
    try {
      const view = await this.removeVoteService.execute(
        String(request.params.id),
        this.requireUserId(request),
      );
      response.status(200).json(this.serialize(view));
    } catch (error: unknown) { next(error); }
  };

  public getMyProfile = async (request: Request, response: Response, next: NextFunction): Promise<void> => {
    try {
      response.status(200).json(
        await this.getCommunityProfileService.execute(this.requireUserId(request)),
      );
    } catch (error: unknown) { next(error); }
  };

  public uploadEvidence = async (request: Request, response: Response, next: NextFunction): Promise<void> => {
    try {
      if (request.file === undefined) {
        throw new InvalidCommunityRequestError("An image file is required.");
      }
      const stored = await this.storeEvidenceService.execute({
        bytes: request.file.buffer,
        mimeType: request.file.mimetype,
        originalName: request.file.originalname,
      });
      response.status(201).json(stored);
    } catch (error: unknown) { next(error); }
  };

  private requireUserId(request: Request): string {
    const userId = request.authentication?.userId;
    if (userId === undefined) throw new Error("Authenticated user is missing.");
    return userId;
  }

  private serialize(view: CommunityObstacleView): ObstacleResponse {
    const data = view.obstacle.data;
    return obstacleResponseSchema.parse({
      id: data.id,
      type: data.type,
      status: data.status,
      description: data.description,
      reportedCoordinate: data.reportedCoordinate.toTuple(),
      snappedCoordinate: data.snappedCoordinate.toTuple(),
      ...(data.locationAccuracyMeters === undefined ? {} : { locationAccuracyMeters: data.locationAccuracyMeters }),
      snapDistanceMeters: data.snapDistanceMeters,
      ...(data.osmWayId === undefined ? {} : { osmWayId: data.osmWayId }),
      ...(data.segmentStartNodeId === undefined ? {} : { segmentStartNodeId: data.segmentStartNodeId }),
      ...(data.segmentEndNodeId === undefined ? {} : { segmentEndNodeId: data.segmentEndNodeId }),
      affectedSide: data.affectedSide,
      affectedDirection: data.affectedDirection,
      affectedRadiusMeters: data.affectedRadiusMeters,
      blocksPassage: data.blocksPassage,
      ...(data.canBeBypassed === undefined ? {} : { canBeBypassed: data.canBeBypassed }),
      ...(data.minimumClearWidthCentimeters === undefined ? {} : { minimumClearWidthCentimeters: data.minimumClearWidthCentimeters }),
      ...(data.verticalBarrierHeightCentimeters === undefined ? {} : { verticalBarrierHeightCentimeters: data.verticalBarrierHeightCentimeters }),
      ...(data.affectedLengthMeters === undefined ? {} : { affectedLengthMeters: data.affectedLengthMeters }),
      ...(data.stepCount === undefined ? {} : { stepCount: data.stepCount }),
      ...(data.hasRamp === undefined ? {} : { hasRamp: data.hasRamp }),
      ...(data.hasHandrail === undefined ? {} : { hasHandrail: data.hasHandrail }),
      permanence: data.permanence,
      ...(data.expectedEndAt === undefined ? {} : { expectedEndAt: data.expectedEndAt.toISOString() }),
      observedAt: data.observedAt.toISOString(),
      confidence: data.confidence,
      authorId: data.authorId,
      authorDisplayName: data.authorDisplayName,
      evidenceImageUrls: data.evidenceImageUrls,
      votes: view.votes,
      createdAt: data.createdAt.toISOString(),
      updatedAt: data.updatedAt.toISOString(),
    });
  }
}

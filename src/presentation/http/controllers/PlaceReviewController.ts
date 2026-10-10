import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { AuthenticationError } from "../../../application/errors/AuthenticationError.js";
import {
  DeletePlaceReviewService,
  ListPlaceReviewsService,
  ListRatedPlacesService,
  WritePlaceReviewService,
} from "../../../application/services/PlaceReviewServices.js";
import {
  maximumAccessibilityRating,
  maximumReviewCommentLength,
  minimumAccessibilityRating,
  PlaceReview,
  PlaceReviewSummary,
  RatedPlace,
} from "../../../domain/models/PlaceReview.js";

const placeIdSchema = z.string().regex(/^(node|way|relation)-\d{1,15}$/);
const listQuerySchema = z.object({
  cursor: z.string().min(1).max(64).optional(),
});
const areaQuerySchema = z
  .object({
    south: z.coerce.number().min(-90).max(90),
    west: z.coerce.number().min(-180).max(180),
    north: z.coerce.number().min(-90).max(90),
    east: z.coerce.number().min(-180).max(180),
  })
  .refine((area): boolean => area.south < area.north && area.west < area.east, "Invalid map area");
const writeBodySchema = z.object({
  rating: z.number().int().min(minimumAccessibilityRating).max(maximumAccessibilityRating),
  comment: z.string().max(maximumReviewCommentLength + 200).nullable().optional(),
});

export interface PlaceReviewResponse {
  readonly id: string;
  readonly authorId: string;
  readonly authorDisplayName: string;
  readonly rating: number;
  readonly comment: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface PlaceReviewsResponse {
  readonly summary: PlaceReviewSummary;
  readonly reviews: readonly PlaceReviewResponse[];
  readonly nextCursor: string | null;
}

export interface RatedPlacesResponse {
  readonly places: readonly RatedPlace[];
}

export class PlaceReviewController {
  public constructor(
    private readonly listPlaceReviewsService: ListPlaceReviewsService,
    private readonly writePlaceReviewService: WritePlaceReviewService,
    private readonly deletePlaceReviewService: DeletePlaceReviewService,
    private readonly listRatedPlacesService: ListRatedPlacesService,
  ) {}

  public listRated = async (
    request: Request,
    response: Response<RatedPlacesResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const area = areaQuerySchema.parse(request.query);
      const places = await this.listRatedPlacesService.execute(area);
      response.set("Cache-Control", "public, max-age=60");
      response.status(200).json({ places });
    } catch (error: unknown) {
      next(error);
    }
  };

  public list = async (
    request: Request,
    response: Response<PlaceReviewsResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const placeId = placeIdSchema.parse(request.params["placeId"]);
      const query = listQuerySchema.parse(request.query);
      const result = await this.listPlaceReviewsService.execute(placeId, query.cursor ?? null);
      response.set("Cache-Control", "no-store");
      response.status(200).json({
        summary: result.summary,
        reviews: result.reviews.map((review: PlaceReview): PlaceReviewResponse => this.serialize(review)),
        nextCursor: result.nextCursor,
      });
    } catch (error: unknown) {
      next(error);
    }
  };

  public writeOwn = async (
    request: Request,
    response: Response<PlaceReviewResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const placeId = placeIdSchema.parse(request.params["placeId"]);
      const body = writeBodySchema.parse(request.body);
      const review = await this.writePlaceReviewService.execute({
        placeId,
        authorId: this.requireUserId(request),
        rating: body.rating,
        comment: body.comment ?? null,
      });
      response.status(200).json(this.serialize(review));
    } catch (error: unknown) {
      next(error);
    }
  };

  public deleteOwn = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const placeId = placeIdSchema.parse(request.params["placeId"]);
      await this.deletePlaceReviewService.execute(placeId, this.requireUserId(request));
      response.status(204).send();
    } catch (error: unknown) {
      next(error);
    }
  };

  private serialize(review: PlaceReview): PlaceReviewResponse {
    return {
      id: review.id,
      authorId: review.authorId,
      authorDisplayName: review.authorDisplayName,
      rating: review.rating.value,
      comment: review.comment,
      createdAt: review.createdAt.toISOString(),
      updatedAt: review.updatedAt.toISOString(),
    };
  }

  private requireUserId(request: Request): string {
    const userId = request.authentication?.userId;
    if (userId === undefined) throw new AuthenticationError();
    return userId;
  }
}

import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { AuthenticationError } from "../../../application/errors/AuthenticationError.js";
import {
  AnswerPlaceQuestionService,
  GetOwnPlaceAnswersService,
  GetPlaceAnswersService,
  PlaceAnswersSummary,
} from "../../../application/services/PlaceAnswerServices.js";
import { OwnPlaceAnswers, placeAccessibilityQuestionIds } from "../../../domain/models/PlaceAccessibilityQuestion.js";

const placeIdSchema = z.string().regex(/^(node|way|relation)-\d{1,15}$/);
const questionIdSchema = z.enum(placeAccessibilityQuestionIds);
const answerBodySchema = z.object({
  answer: z.boolean().nullable(),
});

export interface OwnPlaceAnswersResponse {
  readonly answers: OwnPlaceAnswers;
}

export class PlaceAnswerController {
  public constructor(
    private readonly getPlaceAnswersService: GetPlaceAnswersService,
    private readonly getOwnPlaceAnswersService: GetOwnPlaceAnswersService,
    private readonly answerPlaceQuestionService: AnswerPlaceQuestionService,
  ) {}

  public summary = async (
    request: Request,
    response: Response<PlaceAnswersSummary>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const placeId = placeIdSchema.parse(request.params["placeId"]);
      const summary = await this.getPlaceAnswersService.execute(placeId);
      response.set("Cache-Control", "no-store");
      response.status(200).json(summary);
    } catch (error: unknown) {
      next(error);
    }
  };

  public own = async (
    request: Request,
    response: Response<OwnPlaceAnswersResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const placeId = placeIdSchema.parse(request.params["placeId"]);
      const answers = await this.getOwnPlaceAnswersService.execute(placeId, this.requireUserId(request));
      response.set("Cache-Control", "no-store");
      response.status(200).json({ answers });
    } catch (error: unknown) {
      next(error);
    }
  };

  public answer = async (
    request: Request,
    response: Response<PlaceAnswersSummary>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const placeId = placeIdSchema.parse(request.params["placeId"]);
      const questionId = questionIdSchema.parse(request.params["questionId"]);
      const body = answerBodySchema.parse(request.body);
      const summary = await this.answerPlaceQuestionService.execute({
        placeId,
        userId: this.requireUserId(request),
        questionId,
        answer: body.answer,
      });
      response.status(200).json(summary);
    } catch (error: unknown) {
      next(error);
    }
  };

  private requireUserId(request: Request): string {
    const userId = request.authentication?.userId;
    if (userId === undefined) throw new AuthenticationError();
    return userId;
  }
}

import { NextFunction, Request, Response } from "express";
import {
  ContinueAssistantConversationService,
  CreateRealtimeSessionService,
  SearchWebService,
  SynthesizeSpeechService,
  TranscribeSpeechService,
} from "../../../application/services/AssistantServices.js";
import { InvalidAssistantRequestError } from "../../../application/errors/AssistantErrors.js";
import {
  AssistantStatusResponseBody,
  AssistantTurnResponseBody,
  assistantTurnRequestSchema,
  RealtimeSessionResponseBody,
  realtimeSessionRequestSchema,
  WebSearchResponseBody,
  webSearchRequestSchema,
  speechRequestSchema,
  TranscriptionResponseBody,
} from "../schemas/assistantSchemas.js";

export class AssistantController {
  public constructor(
    private readonly continueConversationService: ContinueAssistantConversationService,
    private readonly transcribeSpeechService: TranscribeSpeechService,
    private readonly synthesizeSpeechService: SynthesizeSpeechService,
    private readonly createRealtimeSessionService: CreateRealtimeSessionService,
    private readonly searchWebService: SearchWebService,
  ) {}

  public searchWeb = async (
    request: Request,
    response: Response<WebSearchResponseBody>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body = webSearchRequestSchema.parse(request.body);
      response.status(200).json({ answer: await this.searchWebService.execute(body) });
    } catch (error: unknown) {
      next(error);
    }
  };

  public createRealtimeSession = async (
    request: Request,
    response: Response<RealtimeSessionResponseBody>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body = realtimeSessionRequestSchema.parse(request.body);
      const session = await this.createRealtimeSessionService.execute(body);
      response.setHeader("Cache-Control", "no-store");
      response.status(201).json(session);
    } catch (error: unknown) {
      next(error);
    }
  };

  public speak = async (request: Request, response: Response, next: NextFunction): Promise<void> => {
    try {
      const body = speechRequestSchema.parse(request.body);
      const speech = await this.synthesizeSpeechService.execute(body);
      response.setHeader("Cache-Control", "private, max-age=86400");
      response.type(speech.mimeType).status(200).send(speech.audio);
    } catch (error: unknown) {
      next(error);
    }
  };

  public getStatus = (_request: Request, response: Response<AssistantStatusResponseBody>): void => {
    response.status(200).json({
      available: this.continueConversationService.isAvailable,
      realtime: this.createRealtimeSessionService.isAvailable,
    });
  };

  public continueConversation = async (
    request: Request,
    response: Response<AssistantTurnResponseBody>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body = assistantTurnRequestSchema.parse(request.body);
      const message = await this.continueConversationService.execute(body);
      response.status(200).json({ message });
    } catch (error: unknown) {
      next(error);
    }
  };

  public transcribe = async (
    request: Request,
    response: Response<TranscriptionResponseBody>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const audio = request.file;
      if (audio === undefined) throw new InvalidAssistantRequestError("An audio recording is required");
      const text = await this.transcribeSpeechService.execute({
        audio: audio.buffer,
        mimeType: audio.mimetype,
      });
      response.status(200).json({ text });
    } catch (error: unknown) {
      next(error);
    }
  };
}

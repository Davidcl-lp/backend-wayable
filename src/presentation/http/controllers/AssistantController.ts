import { NextFunction, Request, Response } from "express";
import {
  ContinueAssistantConversationService,
  TranscribeSpeechService,
} from "../../../application/services/AssistantServices.js";
import { InvalidAssistantRequestError } from "../../../application/errors/AssistantErrors.js";
import {
  AssistantStatusResponseBody,
  AssistantTurnResponseBody,
  assistantTurnRequestSchema,
  TranscriptionResponseBody,
} from "../schemas/assistantSchemas.js";

export class AssistantController {
  public constructor(
    private readonly continueConversationService: ContinueAssistantConversationService,
    private readonly transcribeSpeechService: TranscribeSpeechService,
  ) {}

  public getStatus = (_request: Request, response: Response<AssistantStatusResponseBody>): void => {
    response.status(200).json({
      available: this.continueConversationService.isAvailable,
      realtime: false,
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

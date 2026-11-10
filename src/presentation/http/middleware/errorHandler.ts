import { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { StreetNetworkUnavailableError } from "../../../application/errors/StreetNetworkUnavailableError.js";
import { AuthenticationError } from "../../../application/errors/AuthenticationError.js";
import { EmailAlreadyRegisteredError } from "../../../application/errors/EmailAlreadyRegisteredError.js";
import { InvalidPlaceAnswerError, InvalidPlaceReviewError, PlaceDetailsUnavailableError, PlaceNotFoundError } from "../../../application/errors/PlaceErrors.js";
import { InvalidPasswordResetTokenError } from "../../../application/errors/InvalidPasswordResetTokenError.js";
import { HealthDataConsentRequiredError } from "../../../application/errors/HealthDataConsentRequiredError.js";
import { CommunityActionForbiddenError, CommunityResourceNotFoundError, InvalidCommunityRequestError } from "../../../application/errors/CommunityErrors.js";
import multer from "multer";
import {
  AssistantQuotaExceededError,
  AssistantUnavailableError,
  InvalidAssistantRequestError,
} from "../../../application/errors/AssistantErrors.js";

export interface ErrorResponseBody {
  readonly error: string;
  readonly details?: readonly ValidationIssue[];
}

interface ValidationIssue {
  readonly path: string;
  readonly message: string;
}

export const errorHandler: ErrorRequestHandler<
  Record<string, never>,
  ErrorResponseBody
> = (error: unknown, _request, response, _next): void => {
  if (error instanceof ZodError) {
    const details: ValidationIssue[] = error.issues.map(
      (issue): ValidationIssue => ({
        path: issue.path.join("."),
        message: issue.message,
      }),
    );
    response.status(400).json({ error: "Invalid request", details });
    return;
  }

  if (error instanceof InvalidPlaceReviewError || error instanceof InvalidPlaceAnswerError) {
    response.status(400).json({ error: error.message });
    return;
  }

  if (error instanceof InvalidAssistantRequestError) {
    response.status(400).json({ error: error.message });
    return;
  }

  if (error instanceof AssistantQuotaExceededError) {
    response.status(429).json({ error: error.message });
    return;
  }

  if (error instanceof AssistantUnavailableError) {
    console.error(error.cause ?? error);
    response.status(503).json({ error: error.message });
    return;
  }

  if (error instanceof PlaceNotFoundError) {
    response.status(404).json({ error: error.message });
    return;
  }

  if (error instanceof PlaceDetailsUnavailableError) {
    response.status(503).json({ error: error.message });
    return;
  }

  if (error instanceof StreetNetworkUnavailableError) {
    response.status(503).json({ error: error.message });
    return;
  }

  if (error instanceof AuthenticationError) {
    response.status(401).json({ error: error.message });
    return;
  }

  if (error instanceof InvalidPasswordResetTokenError) {
    response.status(400).json({ error: error.message });
    return;
  }

  if (error instanceof HealthDataConsentRequiredError) {
    response.status(422).json({ error: error.message });
    return;
  }

  if (error instanceof EmailAlreadyRegisteredError) {
    response.status(409).json({ error: error.message });
    return;
  }

  if (error instanceof CommunityResourceNotFoundError) {
    response.status(404).json({ error: error.message });
    return;
  }

  if (error instanceof CommunityActionForbiddenError) {
    response.status(403).json({ error: error.message });
    return;
  }

  if (error instanceof multer.MulterError || error instanceof InvalidCommunityRequestError) {
    response.status(400).json({ error: error.message });
    return;
  }

  console.error(error);
  response.status(500).json({ error: "Unexpected server error" });
};

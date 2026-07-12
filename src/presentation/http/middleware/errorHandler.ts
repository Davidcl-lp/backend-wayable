import { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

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

  console.error(error);
  response.status(500).json({ error: "Unexpected server error" });
};

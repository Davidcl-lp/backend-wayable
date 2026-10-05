import { NextFunction, Request, Response } from "express";
import { RequestPasswordResetService } from "../../../application/services/RequestPasswordResetService.js";
import { ResetPasswordService } from "../../../application/services/ResetPasswordService.js";
import {
  ConfirmPasswordResetBody,
  confirmPasswordResetBodySchema,
  RequestPasswordResetBody,
  requestPasswordResetBodySchema,
} from "../schemas/authSchemas.js";

export class PasswordResetController {
  public constructor(
    private readonly requestPasswordResetService: RequestPasswordResetService,
    private readonly resetPasswordService: ResetPasswordService,
  ) {}

  public request = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body: RequestPasswordResetBody = requestPasswordResetBodySchema.parse(request.body);
      await this.requestPasswordResetService.execute({ email: body.email });
      response.status(202).send();
    } catch (error: unknown) {
      next(error);
    }
  };

  public confirm = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body: ConfirmPasswordResetBody = confirmPasswordResetBodySchema.parse(request.body);
      await this.resetPasswordService.execute({
        token: body.token,
        newPassword: body.password,
      });
      response.status(204).send();
    } catch (error: unknown) {
      next(error);
    }
  };
}

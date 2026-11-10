import { NextFunction, Request, Response } from "express";
import { AuthenticationError } from "../../../application/errors/AuthenticationError.js";
import { DeleteAccountService } from "../../../application/services/DeleteAccountService.js";
import { GetCurrentUserService } from "../../../application/services/GetCurrentUserService.js";
import { LoginUserService } from "../../../application/services/LoginUserService.js";
import { LogoutAllSessionsService } from "../../../application/services/LogoutAllSessionsService.js";
import { LogoutSessionService } from "../../../application/services/LogoutSessionService.js";
import { RefreshSessionService } from "../../../application/services/RefreshSessionService.js";
import { RegisterUserService } from "../../../application/services/RegisterUserService.js";
import { UpdateAccessibilityNeedsService } from "../../../application/services/UpdateAccessibilityNeedsService.js";
import {
  AuthenticationContext,
  AuthenticationResult,
} from "../../../application/services/AuthenticationResult.js";
import { PublicUserAccount } from "../../../domain/models/UserAccount.js";
import {
  AuthenticationResponse,
  AuthenticatedUserResponse,
  DeleteAccountBody,
  deleteAccountBodySchema,
  LoginBody,
  loginBodySchema,
  RegisterBody,
  registerBodySchema,
  UpdateAccessibilityNeedsBody,
  updateAccessibilityNeedsBodySchema,
} from "../schemas/authSchemas.js";
import { RefreshTokenCookieManager } from "../security/RefreshTokenCookieManager.js";

export class AuthController {
  public constructor(
    private readonly registerUserService: RegisterUserService,
    private readonly loginUserService: LoginUserService,
    private readonly refreshSessionService: RefreshSessionService,
    private readonly logoutSessionService: LogoutSessionService,
    private readonly logoutAllSessionsService: LogoutAllSessionsService,
    private readonly getCurrentUserService: GetCurrentUserService,
    private readonly updateAccessibilityNeedsService: UpdateAccessibilityNeedsService,
    private readonly deleteAccountService: DeleteAccountService,
    private readonly refreshTokenCookieManager: RefreshTokenCookieManager,
  ) {}

  public register = async (
    request: Request,
    response: Response<AuthenticationResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body: RegisterBody = registerBodySchema.parse(request.body);
      const result = await this.registerUserService.execute({
        ...body,
        ...this.getAuthenticationContext(request),
      });
      this.sendAuthenticationResult(response, result, 201);
    } catch (error: unknown) {
      next(error);
    }
  };

  public login = async (
    request: Request,
    response: Response<AuthenticationResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body: LoginBody = loginBodySchema.parse(request.body);
      const result = await this.loginUserService.execute({
        ...body,
        ...this.getAuthenticationContext(request),
      });
      this.sendAuthenticationResult(response, result, 200);
    } catch (error: unknown) {
      next(error);
    }
  };

  public refresh = async (
    request: Request,
    response: Response<AuthenticationResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const refreshToken = this.refreshTokenCookieManager.read(request);

      if (refreshToken === undefined) {
        throw new AuthenticationError("Refresh token missing");
      }

      const result = await this.refreshSessionService.execute({
        refreshToken,
        ...this.getAuthenticationContext(request),
      });
      this.sendAuthenticationResult(response, result, 200);
    } catch (error: unknown) {
      next(error);
    }
  };

  public logout = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      await this.logoutSessionService.execute(
        this.refreshTokenCookieManager.read(request),
      );
      this.refreshTokenCookieManager.clear(response);
      response.status(204).send();
    } catch (error: unknown) {
      next(error);
    }
  };

  public logoutAll = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const userId = this.getAuthenticatedUserId(request);
      await this.logoutAllSessionsService.execute(userId);
      this.refreshTokenCookieManager.clear(response);
      response.status(204).send();
    } catch (error: unknown) {
      next(error);
    }
  };

  public getCurrentUser = async (
    request: Request,
    response: Response<AuthenticatedUserResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = await this.getCurrentUserService.execute(
        this.getAuthenticatedUserId(request),
      );
      response.status(200).json(this.toUserResponse(user));
    } catch (error: unknown) {
      next(error);
    }
  };

  public updateAccessibilityNeeds = async (
    request: Request,
    response: Response<AuthenticatedUserResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body: UpdateAccessibilityNeedsBody = updateAccessibilityNeedsBodySchema.parse(
        request.body,
      );
      const user = await this.updateAccessibilityNeedsService.execute({
        userId: this.getAuthenticatedUserId(request),
        accessibilityProfiles: body.accessibilityProfiles,
        healthDataConsent: body.healthDataConsent,
      });
      response.status(200).json(this.toUserResponse(user));
    } catch (error: unknown) {
      next(error);
    }
  };

  public deleteAccount = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body: DeleteAccountBody = deleteAccountBodySchema.parse(request.body);
      await this.deleteAccountService.execute({
        userId: this.getAuthenticatedUserId(request),
        password: body.password,
      });
      this.refreshTokenCookieManager.clear(response);
      response.status(204).send();
    } catch (error: unknown) {
      next(error);
    }
  };

  private sendAuthenticationResult(
    response: Response<AuthenticationResponse>,
    result: AuthenticationResult,
    statusCode: 200 | 201,
  ): void {
    this.refreshTokenCookieManager.write(
      response,
      result.refreshToken,
      result.refreshTokenExpiresAt,
    );
    response.status(statusCode).json({
      user: this.toUserResponse(result.user),
      accessToken: result.accessToken,
      accessTokenExpiresAt: result.accessTokenExpiresAt.toISOString(),
    });
  }

  private toUserResponse(user: PublicUserAccount): AuthenticatedUserResponse {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      accessibilityProfiles: user.accessibilityProfiles,
      healthDataConsentGrantedAt:
        user.healthDataConsentGrantedAt?.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private getAuthenticationContext(request: Request): AuthenticationContext {
    const userAgent = request.header("user-agent");
    const ipAddress = request.ip;
    return {
      ...(userAgent === undefined ? {} : { userAgent }),
      ...(ipAddress === undefined ? {} : { ipAddress }),
    };
  }

  private getAuthenticatedUserId(request: Request): string {
    if (request.authentication === undefined) {
      throw new AuthenticationError();
    }

    return request.authentication.userId;
  }
}

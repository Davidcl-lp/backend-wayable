import { PrismaClient } from "@prisma/client";
import { GetCurrentUserService } from "../application/services/GetCurrentUserService.js";
import { LoginUserService } from "../application/services/LoginUserService.js";
import { LogoutAllSessionsService } from "../application/services/LogoutAllSessionsService.js";
import { LogoutSessionService } from "../application/services/LogoutSessionService.js";
import { RefreshSessionService } from "../application/services/RefreshSessionService.js";
import { RegisterUserService } from "../application/services/RegisterUserService.js";
import { UpdateAccessibilityProfileService } from "../application/services/UpdateAccessibilityProfileService.js";
import { RoutePlanningService } from "../application/services/RoutePlanningService.js";
import { SessionIssuer } from "../application/services/SessionIssuer.js";
import { Environment } from "../config/Environment.js";
import { AccessibleRouteFinder } from "../domain/services/AccessibleRouteFinder.js";
import { AccessibilityCostPolicyFactory } from "../domain/services/accessibility/AccessibilityCostPolicyFactory.js";
import { OpenStreetMapAccessibilityAdapter } from "../infrastructure/overpass/OpenStreetMapAccessibilityAdapter.js";
import { OverpassStreetGraphMapper } from "../infrastructure/overpass/OverpassStreetGraphMapper.js";
import { OverpassStreetNetworkRepository } from "../infrastructure/repositories/OverpassStreetNetworkRepository.js";
import { PrismaAuthSessionRepository } from "../infrastructure/prisma/PrismaAuthSessionRepository.js";
import { PrismaUserAccountRepository } from "../infrastructure/prisma/PrismaUserAccountRepository.js";
import { ArgonPasswordHasher } from "../infrastructure/security/ArgonPasswordHasher.js";
import { JoseAccessTokenProvider } from "../infrastructure/security/JoseAccessTokenProvider.js";
import { SecureRefreshTokenProvider } from "../infrastructure/security/SecureRefreshTokenProvider.js";
import { UuidIdentifierGenerator } from "../infrastructure/security/UuidIdentifierGenerator.js";
import { AuthController } from "../presentation/http/controllers/AuthController.js";
import { RouteController } from "../presentation/http/controllers/RouteController.js";
import { AuthenticationMiddleware } from "../presentation/http/middleware/AuthenticationMiddleware.js";
import { RefreshTokenCookieManager } from "../presentation/http/security/RefreshTokenCookieManager.js";

export interface ApplicationDependencies {
  readonly routeController: RouteController;
  readonly authController: AuthController;
  readonly authenticationMiddleware: AuthenticationMiddleware;
}

export function createApplicationDependencies(
  environment: Environment,
): ApplicationDependencies {
  const prismaClient = new PrismaClient({
    datasourceUrl: environment.DATABASE_URL,
  });
  const userAccountRepository = new PrismaUserAccountRepository(prismaClient);
  const authSessionRepository = new PrismaAuthSessionRepository(prismaClient);
  const passwordHasher = new ArgonPasswordHasher();
  const accessTokenProvider = new JoseAccessTokenProvider(
    environment.ACCESS_TOKEN_SECRET,
    environment.ACCESS_TOKEN_TTL_MINUTES,
    environment.TOKEN_ISSUER,
    environment.TOKEN_AUDIENCE,
  );
  const refreshTokenProvider = new SecureRefreshTokenProvider();
  const sessionIssuer = new SessionIssuer(
    authSessionRepository,
    accessTokenProvider,
    refreshTokenProvider,
    new UuidIdentifierGenerator(),
    environment.REFRESH_TOKEN_TTL_DAYS,
  );
  const registerUserService = new RegisterUserService(
    userAccountRepository,
    passwordHasher,
    sessionIssuer,
  );
  const loginUserService = new LoginUserService(
    userAccountRepository,
    passwordHasher,
    sessionIssuer,
  );
  const refreshSessionService = new RefreshSessionService(
    authSessionRepository,
    userAccountRepository,
    accessTokenProvider,
    refreshTokenProvider,
    environment.REFRESH_TOKEN_TTL_DAYS,
  );
  const logoutSessionService = new LogoutSessionService(
    authSessionRepository,
    refreshTokenProvider,
  );
  const logoutAllSessionsService = new LogoutAllSessionsService(
    authSessionRepository,
  );
  const getCurrentUserService = new GetCurrentUserService(userAccountRepository);
  const refreshTokenCookieManager = new RefreshTokenCookieManager(
    environment.COOKIE_SECURE === undefined
      ? environment.NODE_ENV === "production"
      : environment.COOKIE_SECURE === "true",
  );

  const streetNetworkRepository = new OverpassStreetNetworkRepository(
    environment.OVERPASS_API_URL,
    environment.OVERPASS_SEARCH_RADIUS_KM,
    new OverpassStreetGraphMapper(new OpenStreetMapAccessibilityAdapter()),
  );
  const routePlanningService = new RoutePlanningService(
    streetNetworkRepository,
    new AccessibleRouteFinder(),
    new AccessibilityCostPolicyFactory(),
  );

  return {
    routeController: new RouteController(routePlanningService),
    authController: new AuthController(
      registerUserService,
      loginUserService,
      refreshSessionService,
      logoutSessionService,
      logoutAllSessionsService,
      getCurrentUserService,
      new UpdateAccessibilityProfileService(userAccountRepository),
      refreshTokenCookieManager,
    ),
    authenticationMiddleware: new AuthenticationMiddleware(accessTokenProvider),
  };
}

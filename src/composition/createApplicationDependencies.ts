import { PrismaClient } from "@prisma/client";
import { join } from "node:path";
import { StoreObstacleEvidenceService } from "../application/services/community/StoreObstacleEvidenceService.js";
import { SharpImageMetadataRemover } from "../infrastructure/storage/SharpImageMetadataRemover.js";
import { SupabaseEvidenceStorage } from "../infrastructure/storage/SupabaseEvidenceStorage.js";
import { LocalEvidenceStorage } from "../infrastructure/storage/LocalEvidenceStorage.js";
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
import { CreatePhysicalObstacleService } from "../application/services/community/CreatePhysicalObstacleService.js";
import { RevisePhysicalObstacleService } from "../application/services/community/RevisePhysicalObstacleService.js";
import { FindObstacleLocationCandidatesService } from "../application/services/community/FindObstacleLocationCandidatesService.js";
import { GetCommunityObstacleService, GetCommunityProfileService, ListCommunityObstaclesService } from "../application/services/community/CommunityQueryServices.js";
import { RemovePhysicalObstacleVoteService, VotePhysicalObstacleService } from "../application/services/community/ObstacleVoteServices.js";
import { ObstacleConsensusPolicy } from "../domain/services/community/ObstacleConsensusPolicy.js";
import { ReputationPolicy } from "../domain/services/community/ReputationPolicy.js";
import { CommunityObstacleGraphAdapter } from "../infrastructure/community/CommunityObstacleGraphAdapter.js";
import { CommunityEnrichedStreetNetworkRepository } from "../infrastructure/repositories/CommunityEnrichedStreetNetworkRepository.js";
import { PrismaCommunityMapper } from "../infrastructure/prisma/PrismaCommunityMapper.js";
import { PrismaCommunityRepository } from "../infrastructure/prisma/PrismaCommunityRepository.js";
import { CommunityController } from "../presentation/http/controllers/CommunityController.js";
import { RouteController } from "../presentation/http/controllers/RouteController.js";
import { RouteManeuverBuilder } from "../domain/services/RouteManeuverBuilder.js";
import { AuthenticationMiddleware } from "../presentation/http/middleware/AuthenticationMiddleware.js";
import { RefreshTokenCookieManager } from "../presentation/http/security/RefreshTokenCookieManager.js";

export interface ApplicationDependencies {
  readonly routeController: RouteController;
  readonly authController: AuthController;
  readonly authenticationMiddleware: AuthenticationMiddleware;
  readonly communityController: CommunityController;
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

  const overpassStreetNetworkRepository = new OverpassStreetNetworkRepository(
    environment.OVERPASS_API_URL,
    environment.OVERPASS_SEARCH_RADIUS_KM,
    new OverpassStreetGraphMapper(new OpenStreetMapAccessibilityAdapter()),
  );
  const communityRepository = new PrismaCommunityRepository(
    prismaClient,
    new PrismaCommunityMapper(),
    new ObstacleConsensusPolicy(),
    new ReputationPolicy(),
  );
  const streetNetworkRepository = new CommunityEnrichedStreetNetworkRepository(
    overpassStreetNetworkRepository,
    communityRepository,
    new CommunityObstacleGraphAdapter(),
    environment.OVERPASS_SEARCH_RADIUS_KM,
  );
  const evidenceStorage =
    environment.SUPABASE_URL !== undefined &&
    environment.SUPABASE_SERVICE_ROLE_KEY !== undefined
      ? new SupabaseEvidenceStorage(
          environment.SUPABASE_URL,
          environment.SUPABASE_SERVICE_ROLE_KEY,
          environment.SUPABASE_STORAGE_BUCKET,
        )
      : new LocalEvidenceStorage(
          join(process.cwd(), "uploads"),
          environment.PUBLIC_API_URL,
        );
  const communityController = new CommunityController(
    new CreatePhysicalObstacleService(communityRepository),
    new RevisePhysicalObstacleService(communityRepository),
    new FindObstacleLocationCandidatesService(overpassStreetNetworkRepository),
    new ListCommunityObstaclesService(communityRepository),
    new GetCommunityObstacleService(communityRepository),
    new VotePhysicalObstacleService(communityRepository),
    new RemovePhysicalObstacleVoteService(communityRepository),
    new GetCommunityProfileService(communityRepository),
    new StoreObstacleEvidenceService(evidenceStorage, new SharpImageMetadataRemover()),
  );
  const routePlanningService = new RoutePlanningService(
    streetNetworkRepository,
    new AccessibleRouteFinder(),
    new AccessibilityCostPolicyFactory(),
  );

  return {
    routeController: new RouteController(routePlanningService, new RouteManeuverBuilder()),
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
    communityController,
  };
}

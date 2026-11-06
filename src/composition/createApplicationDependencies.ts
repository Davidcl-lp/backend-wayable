import { RouteManeuverBuilder } from "../domain/services/RouteManeuverBuilder.js";
import { AssistantController } from "../presentation/http/controllers/AssistantController.js";
import {
  ContinueAssistantConversationService,
  CreateRealtimeSessionService,
  DailyAssistantBudget,
  SearchWebService,
  SynthesizeSpeechService,
  TranscribeSpeechService,
} from "../application/services/AssistantServices.js";
import {
  OpenAiChatLanguageModel,
  OpenAiRealtimeSessionProvider,
  OpenAiSpeechTranscriber,
  OpenAiTextToSpeech,
  OpenAiWebSearcher,
} from "../infrastructure/openai/OpenAiAssistantClients.js";
import { PrismaClient } from "@prisma/client";
import { join } from "node:path";
import { GetCurrentUserService } from "../application/services/GetCurrentUserService.js";
import { LoginUserService } from "../application/services/LoginUserService.js";
import { LogoutAllSessionsService } from "../application/services/LogoutAllSessionsService.js";
import { LogoutSessionService } from "../application/services/LogoutSessionService.js";
import { RefreshSessionService } from "../application/services/RefreshSessionService.js";
import { RegisterUserService } from "../application/services/RegisterUserService.js";
import { DeleteAccountService } from "../application/services/DeleteAccountService.js";
import { PurgeExpiredPasswordResetsService } from "../application/services/PurgeExpiredPasswordResetsService.js";
import { RequestPasswordResetService } from "../application/services/RequestPasswordResetService.js";
import { ResetPasswordService } from "../application/services/ResetPasswordService.js";
import { PasswordResetEmailComposer } from "../application/email/PasswordResetEmailComposer.js";
import { EmailSender } from "../application/email/EmailSender.js";
import {
  BackfillReviewedPlacesService,
  DeletePlaceReviewService,
  ListPlaceReviewsService,
  ListRatedPlacesService,
  WritePlaceReviewService,
} from "../application/services/PlaceReviewServices.js";
import { GetPlaceDetailsService } from "../application/services/GetPlaceDetailsService.js";
import { PurgeExpiredSessionsService } from "../application/services/PurgeExpiredSessionsService.js";
import { UpdateAccessibilityNeedsService } from "../application/services/UpdateAccessibilityNeedsService.js";
import { RoutePlanningService } from "../application/services/RoutePlanningService.js";
import { CreatePhysicalObstacleService } from "../application/services/community/CreatePhysicalObstacleService.js";
import { RevisePhysicalObstacleService } from "../application/services/community/RevisePhysicalObstacleService.js";
import { FindObstacleLocationCandidatesService } from "../application/services/community/FindObstacleLocationCandidatesService.js";
import { GetCommunityObstacleService, GetCommunityProfileService, ListCommunityObstaclesService } from "../application/services/community/CommunityQueryServices.js";
import { RemovePhysicalObstacleVoteService, VotePhysicalObstacleService } from "../application/services/community/ObstacleVoteServices.js";
import { StoreObstacleEvidenceService } from "../application/services/community/StoreObstacleEvidenceService.js";
import { SessionIssuer } from "../application/services/SessionIssuer.js";
import { Environment } from "../config/Environment.js";
import { AccessibleRouteFinder } from "../domain/services/AccessibleRouteFinder.js";
import { AccessibilityCostPolicyFactory } from "../domain/services/accessibility/AccessibilityCostPolicyFactory.js";
import { ObstacleConsensusPolicy } from "../domain/services/community/ObstacleConsensusPolicy.js";
import { ReputationPolicy } from "../domain/services/community/ReputationPolicy.js";
import { CommunityObstacleGraphAdapter } from "../infrastructure/community/CommunityObstacleGraphAdapter.js";
import { OpenStreetMapAccessibilityAdapter } from "../infrastructure/overpass/OpenStreetMapAccessibilityAdapter.js";
import { OverpassStreetGraphMapper } from "../infrastructure/overpass/OverpassStreetGraphMapper.js";
import { OverpassStreetNetworkRepository } from "../infrastructure/repositories/OverpassStreetNetworkRepository.js";
import { PrismaAuthSessionRepository } from "../infrastructure/prisma/PrismaAuthSessionRepository.js";
import { PrismaUserAccountRepository } from "../infrastructure/prisma/PrismaUserAccountRepository.js";
import { PrismaCommunityMapper } from "../infrastructure/prisma/PrismaCommunityMapper.js";
import { PrismaCommunityRepository } from "../infrastructure/prisma/PrismaCommunityRepository.js";
import { CommunityEnrichedStreetNetworkRepository } from "../infrastructure/repositories/CommunityEnrichedStreetNetworkRepository.js";
import { LocalEvidenceStorage } from "../infrastructure/storage/LocalEvidenceStorage.js";
import { SmtpEmailSender } from "../infrastructure/email/SmtpEmailSender.js";
import { UnconfiguredEmailSender } from "../infrastructure/email/UnconfiguredEmailSender.js";
import { PrismaPasswordResetRepository } from "../infrastructure/prisma/PrismaPasswordResetRepository.js";
import { SecurePasswordResetTokenProvider } from "../infrastructure/security/SecurePasswordResetTokenProvider.js";
import { PasswordResetController } from "../presentation/http/controllers/PasswordResetController.js";
import { CachedPlaceDetailsRepository } from "../infrastructure/cache/CachedPlaceDetailsRepository.js";
import { CachedPlacePhotoProvider } from "../infrastructure/cache/CachedPlacePhotoProvider.js";
import { OpeningHoursEvaluator } from "../infrastructure/openinghours/OpeningHoursEvaluator.js";
import { OpenStreetMapPlaceMapper } from "../infrastructure/overpass/OpenStreetMapPlaceMapper.js";
import { OverpassPlaceDetailsRepository } from "../infrastructure/overpass/OverpassPlaceDetailsRepository.js";
import { OverpassNearbyPlaceRepository } from "../infrastructure/overpass/OverpassNearbyPlaceRepository.js";
import { CachedNearbyPlaceRepository } from "../infrastructure/cache/CachedNearbyPlaceRepository.js";
import { ListNearbyPlacesService } from "../application/services/ListNearbyPlacesService.js";
import { NearbyPlaceController } from "../presentation/http/controllers/NearbyPlaceController.js";
import { WikimediaPhotoProvider } from "../infrastructure/wikimedia/WikimediaPhotoProvider.js";
import { PrismaPlaceReviewRepository } from "../infrastructure/prisma/PrismaPlaceReviewRepository.js";
import { PrismaPlaceAnswerRepository } from "../infrastructure/prisma/PrismaPlaceAnswerRepository.js";
import { PlaceAnswerController } from "../presentation/http/controllers/PlaceAnswerController.js";
import {
  AnswerPlaceQuestionService,
  GetOwnPlaceAnswersService,
  GetPlaceAnswersService,
} from "../application/services/PlaceAnswerServices.js";
import { PlaceReviewController } from "../presentation/http/controllers/PlaceReviewController.js";
import { PlaceController } from "../presentation/http/controllers/PlaceController.js";
import { SharpImageMetadataRemover } from "../infrastructure/storage/SharpImageMetadataRemover.js";
import { SupabaseEvidenceStorage } from "../infrastructure/storage/SupabaseEvidenceStorage.js";
import { ArgonPasswordHasher } from "../infrastructure/security/ArgonPasswordHasher.js";
import { JoseAccessTokenProvider } from "../infrastructure/security/JoseAccessTokenProvider.js";
import { SecureRefreshTokenProvider } from "../infrastructure/security/SecureRefreshTokenProvider.js";
import { UuidIdentifierGenerator } from "../infrastructure/security/UuidIdentifierGenerator.js";
import { AuthController } from "../presentation/http/controllers/AuthController.js";
import { RouteController } from "../presentation/http/controllers/RouteController.js";
import { CommunityController } from "../presentation/http/controllers/CommunityController.js";
import { AuthenticationMiddleware } from "../presentation/http/middleware/AuthenticationMiddleware.js";
import { RefreshTokenCookieManager } from "../presentation/http/security/RefreshTokenCookieManager.js";

export interface ApplicationDependencies {
  readonly routeController: RouteController;
  readonly assistantController: AssistantController;
  readonly authController: AuthController;
  readonly authenticationMiddleware: AuthenticationMiddleware;
  readonly communityController: CommunityController;
  readonly passwordResetController: PasswordResetController;
  readonly placeController: PlaceController;
  readonly placeReviewController: PlaceReviewController;
  readonly placeAnswerController: PlaceAnswerController;
  readonly nearbyPlaceController: NearbyPlaceController;
  readonly backfillReviewedPlacesService: BackfillReviewedPlacesService;
  readonly purgeExpiredSessionsService: PurgeExpiredSessionsService;
  readonly purgeExpiredPasswordResetsService: PurgeExpiredPasswordResetsService;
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
  const refreshTokenProvider = new SecureRefreshTokenProvider();
  const accessTokenProvider = new JoseAccessTokenProvider(
    environment.ACCESS_TOKEN_SECRET,
    environment.ACCESS_TOKEN_TTL_MINUTES,
    environment.TOKEN_ISSUER,
    environment.TOKEN_AUDIENCE,
  );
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
  const getCurrentUserService = new GetCurrentUserService(
    userAccountRepository,
  );
  const refreshTokenCookieManager = new RefreshTokenCookieManager(
    environment.COOKIE_SECURE === undefined
      ? environment.NODE_ENV === "production"
      : environment.COOKIE_SECURE === "true",
  );
  const streetGraphMapper = new OverpassStreetGraphMapper(
    new OpenStreetMapAccessibilityAdapter(),
  );
  const overpassStreetNetworkRepository = new OverpassStreetNetworkRepository(
    environment.OVERPASS_API_URL,
    environment.OVERPASS_SEARCH_RADIUS_KM,
    streetGraphMapper,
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
  const accessibleRouteFinder = new AccessibleRouteFinder();
  const routePlanningService = new RoutePlanningService(
    streetNetworkRepository,
    accessibleRouteFinder,
    new AccessibilityCostPolicyFactory(),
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

  const passwordResetRepository = new PrismaPasswordResetRepository(prismaClient);
  const passwordResetTokenProvider = new SecurePasswordResetTokenProvider();
  const passwordResetController = new PasswordResetController(
    new RequestPasswordResetService(
      userAccountRepository,
      passwordResetRepository,
      passwordResetTokenProvider,
      createEmailSender(environment),
      new PasswordResetEmailComposer(environment.FRONTEND_ORIGIN),
      { linkValidMinutes: environment.PASSWORD_RESET_TTL_MINUTES, minimumSecondsBetweenEmails: 60 },
    ),
    new ResetPasswordService(
      passwordResetRepository,
      userAccountRepository,
      authSessionRepository,
      passwordHasher,
      passwordResetTokenProvider,
    ),
  );

  const placeMapper = new OpenStreetMapPlaceMapper(
    new OpeningHoursEvaluator({
      latitude: 28.1,
      longitude: -15.43,
      countryCode: "es",
      state: "Canarias",
      timeZone: "Atlantic/Canary",
    }),
  );
  const placeDetailsRepository = new CachedPlaceDetailsRepository(
    new OverpassPlaceDetailsRepository(environment.OVERPASS_API_URL, placeMapper),
    5 * 60 * 1_000,
    500,
  );
  const placeController = new PlaceController(
    new GetPlaceDetailsService(
      placeDetailsRepository,
      new CachedPlacePhotoProvider(new WikimediaPhotoProvider(), 24 * 60 * 60 * 1_000, 1_000),
    ),
  );
  const placeReviewRepository = new PrismaPlaceReviewRepository(prismaClient);
  const placeReviewController = new PlaceReviewController(
    new ListPlaceReviewsService(placeReviewRepository),
    new WritePlaceReviewService(placeReviewRepository, placeDetailsRepository),
    new DeletePlaceReviewService(placeReviewRepository),
    new ListRatedPlacesService(placeReviewRepository),
  );
  const nearbyPlaceController = new NearbyPlaceController(
    new ListNearbyPlacesService(
      new CachedNearbyPlaceRepository(
        new OverpassNearbyPlaceRepository(environment.OVERPASS_API_URL, placeMapper),
        5 * 60 * 1_000,
        200,
      ),
      placeReviewRepository,
    ),
  );
  const placeAnswerRepository = new PrismaPlaceAnswerRepository(prismaClient);
  const getPlaceAnswersService = new GetPlaceAnswersService(placeAnswerRepository);
  const placeAnswerController = new PlaceAnswerController(
    getPlaceAnswersService,
    new GetOwnPlaceAnswersService(placeAnswerRepository),
    new AnswerPlaceQuestionService(placeAnswerRepository, placeDetailsRepository, getPlaceAnswersService),
  );

  const openAiSettings =
    environment.OPENAI_API_KEY === undefined
      ? null
      : { apiKey: environment.OPENAI_API_KEY, baseUrl: environment.OPENAI_BASE_URL };
  const assistantBudget = new DailyAssistantBudget(environment.ASSISTANT_DAILY_REQUEST_LIMIT);
  const assistantController = new AssistantController(
    new ContinueAssistantConversationService(
      openAiSettings === null
        ? null
        : new OpenAiChatLanguageModel(openAiSettings, environment.OPENAI_ASSISTANT_MODEL),
      assistantBudget,
    ),
    new TranscribeSpeechService(
      openAiSettings === null
        ? null
        : new OpenAiSpeechTranscriber(openAiSettings, environment.OPENAI_TRANSCRIPTION_MODEL),
      assistantBudget,
    ),
    new SynthesizeSpeechService(
      openAiSettings === null ? null : new OpenAiTextToSpeech(openAiSettings, environment.OPENAI_SPEECH_MODEL),
      assistantBudget,
    ),
    new CreateRealtimeSessionService(
      openAiSettings === null || environment.OPENAI_REALTIME_MODEL === "off"
        ? null
        : new OpenAiRealtimeSessionProvider(
            openAiSettings,
            environment.OPENAI_REALTIME_MODEL,
            environment.OPENAI_TRANSCRIPTION_MODEL,
          ),
      assistantBudget,
    ),
    new SearchWebService(
      openAiSettings === null ? null : new OpenAiWebSearcher(openAiSettings, environment.OPENAI_WEB_SEARCH_MODEL),
      assistantBudget,
    ),
  );

  return {
    assistantController,
    passwordResetController,
    placeController,
    placeReviewController,
    placeAnswerController,
    nearbyPlaceController,
    backfillReviewedPlacesService: new BackfillReviewedPlacesService(placeReviewRepository, placeDetailsRepository),
    purgeExpiredPasswordResetsService: new PurgeExpiredPasswordResetsService(passwordResetRepository),
    routeController: new RouteController(routePlanningService, new RouteManeuverBuilder()),
    communityController,
    authController: new AuthController(
      registerUserService,
      loginUserService,
      refreshSessionService,
      logoutSessionService,
      logoutAllSessionsService,
      getCurrentUserService,
      new UpdateAccessibilityNeedsService(userAccountRepository),
      new DeleteAccountService(userAccountRepository, passwordHasher, evidenceStorage),
      refreshTokenCookieManager,
    ),
    purgeExpiredSessionsService: new PurgeExpiredSessionsService(authSessionRepository),
    authenticationMiddleware: new AuthenticationMiddleware(
      accessTokenProvider,
    ),
  };
}

function createEmailSender(environment: Environment): EmailSender {
  if (
    environment.SMTP_HOST === undefined ||
    environment.SMTP_USER === undefined ||
    environment.SMTP_PASSWORD === undefined
  ) {
    return new UnconfiguredEmailSender(environment.NODE_ENV === "production");
  }

  return new SmtpEmailSender({
    host: environment.SMTP_HOST,
    port: environment.SMTP_PORT,
    user: environment.SMTP_USER,
    password: environment.SMTP_PASSWORD,
    from: environment.EMAIL_FROM,
  });
}

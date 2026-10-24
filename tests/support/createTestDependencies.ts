import { randomUUID } from "node:crypto";
import {
  AuthSessionRepository,
  CreateAuthSessionData,
  RotateAuthSessionData,
} from "../../src/application/repositories/AuthSessionRepository.js";
import { StreetNetworkRepository } from "../../src/application/repositories/StreetNetworkRepository.js";
import {
  CreateUserAccountData,
  DeletedAccountData,
  UserAccountRepository,
} from "../../src/application/repositories/UserAccountRepository.js";
import { GetCurrentUserService } from "../../src/application/services/GetCurrentUserService.js";
import { LoginUserService } from "../../src/application/services/LoginUserService.js";
import { LogoutAllSessionsService } from "../../src/application/services/LogoutAllSessionsService.js";
import { LogoutSessionService } from "../../src/application/services/LogoutSessionService.js";
import { RefreshSessionService } from "../../src/application/services/RefreshSessionService.js";
import { RegisterUserService } from "../../src/application/services/RegisterUserService.js";
import { RoutePlanningService } from "../../src/application/services/RoutePlanningService.js";
import { SessionIssuer } from "../../src/application/services/SessionIssuer.js";
import { CommunityRepository } from "../../src/application/repositories/CommunityRepository.js";
import { CreatePhysicalObstacleService } from "../../src/application/services/community/CreatePhysicalObstacleService.js";
import { RevisePhysicalObstacleService } from "../../src/application/services/community/RevisePhysicalObstacleService.js";
import { FindObstacleLocationCandidatesService } from "../../src/application/services/community/FindObstacleLocationCandidatesService.js";
import { GetCommunityObstacleService, GetCommunityProfileService, ListCommunityObstaclesService } from "../../src/application/services/community/CommunityQueryServices.js";
import { RemovePhysicalObstacleVoteService, VotePhysicalObstacleService } from "../../src/application/services/community/ObstacleVoteServices.js";
import { StoreObstacleEvidenceService } from "../../src/application/services/community/StoreObstacleEvidenceService.js";
import { SharpImageMetadataRemover } from "../../src/infrastructure/storage/SharpImageMetadataRemover.js";
import { EvidenceStorage } from "../../src/application/storage/EvidenceStorage.js";
import { RouteManeuverBuilder } from "../../src/domain/services/RouteManeuverBuilder.js";
import { PasswordResetRepository } from "../../src/application/repositories/PasswordResetRepository.js";
import { RequestPasswordResetService } from "../../src/application/services/RequestPasswordResetService.js";
import { ResetPasswordService } from "../../src/application/services/ResetPasswordService.js";
import { PurgeExpiredPasswordResetsService } from "../../src/application/services/PurgeExpiredPasswordResetsService.js";
import { PasswordResetEmailComposer } from "../../src/application/email/PasswordResetEmailComposer.js";
import { UnconfiguredEmailSender } from "../../src/infrastructure/email/UnconfiguredEmailSender.js";
import { SecurePasswordResetTokenProvider } from "../../src/infrastructure/security/SecurePasswordResetTokenProvider.js";
import { PasswordResetController } from "../../src/presentation/http/controllers/PasswordResetController.js";
import { PlaceController } from "../../src/presentation/http/controllers/PlaceController.js";
import { GetPlaceDetailsService } from "../../src/application/services/GetPlaceDetailsService.js";
import { PlaceDetailsRepository, PlacePhotoProvider } from "../../src/application/repositories/PlaceDetailsRepository.js";
import { PlaceReviewController } from "../../src/presentation/http/controllers/PlaceReviewController.js";
import { BackfillReviewedPlacesService, DeletePlaceReviewService, ListPlaceReviewsService, ListRatedPlacesService, WritePlaceReviewService } from "../../src/application/services/PlaceReviewServices.js";
import { PlaceReviewRepository } from "../../src/application/repositories/PlaceReviewRepository.js";
import { PlaceAnswerController } from "../../src/presentation/http/controllers/PlaceAnswerController.js";
import { AnswerPlaceQuestionService, GetOwnPlaceAnswersService, GetPlaceAnswersService } from "../../src/application/services/PlaceAnswerServices.js";
import { PlaceAnswerRepository } from "../../src/application/repositories/PlaceAnswerRepository.js";
import { NearbyPlaceController } from "../../src/presentation/http/controllers/NearbyPlaceController.js";
import { ListNearbyPlacesService } from "../../src/application/services/ListNearbyPlacesService.js";
import { NearbyPlaceRepository } from "../../src/application/repositories/NearbyPlaceRepository.js";
import { AssistantController } from "../../src/presentation/http/controllers/AssistantController.js";
import { ContinueAssistantConversationService, CreateRealtimeSessionService, DailyAssistantBudget, SearchWebService, SynthesizeSpeechService, TranscribeSpeechService } from "../../src/application/services/AssistantServices.js";
import { CommunityController } from "../../src/presentation/http/controllers/CommunityController.js";
import { UpdateAccessibilityNeedsService } from "../../src/application/services/UpdateAccessibilityNeedsService.js";
import { ApplicationDependencies } from "../../src/composition/createApplicationDependencies.js";
import { Environment } from "../../src/config/Environment.js";
import { AccessibilityProfileType } from "../../src/domain/models/AccessibilityProfileType.js";
import { AuthSession } from "../../src/domain/models/AuthSession.js";
import { StreetGraph } from "../../src/domain/models/StreetGraph.js";
import { StoredAccessibilityNeeds, UserAccount } from "../../src/domain/models/UserAccount.js";
import { AccessibleRouteFinder } from "../../src/domain/services/AccessibleRouteFinder.js";
import { AccessibilityCostPolicyFactory } from "../../src/domain/services/accessibility/AccessibilityCostPolicyFactory.js";
import { ArgonPasswordHasher } from "../../src/infrastructure/security/ArgonPasswordHasher.js";
import { JoseAccessTokenProvider } from "../../src/infrastructure/security/JoseAccessTokenProvider.js";
import { SecureRefreshTokenProvider } from "../../src/infrastructure/security/SecureRefreshTokenProvider.js";
import { UuidIdentifierGenerator } from "../../src/infrastructure/security/UuidIdentifierGenerator.js";
import { DeleteAccountService } from "../../src/application/services/DeleteAccountService.js";
import { PurgeExpiredSessionsService } from "../../src/application/services/PurgeExpiredSessionsService.js";
import { AuthController } from "../../src/presentation/http/controllers/AuthController.js";
import { RouteController } from "../../src/presentation/http/controllers/RouteController.js";
import { AuthenticationMiddleware } from "../../src/presentation/http/middleware/AuthenticationMiddleware.js";
import { RefreshTokenCookieManager } from "../../src/presentation/http/security/RefreshTokenCookieManager.js";

export function createTestDependencies(environment: Environment): ApplicationDependencies {
  const userAccountRepository = new InMemoryUserAccountRepository();
  const authSessionRepository = new InMemoryAuthSessionRepository();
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

  const communityRepository = {} as CommunityRepository;
  const passwordResetRepository = {} as PasswordResetRepository;
  const passwordResetTokenProvider = new SecurePasswordResetTokenProvider();

  return {
    placeController: new PlaceController(
      new GetPlaceDetailsService({} as PlaceDetailsRepository, {} as PlacePhotoProvider),
    ),
    placeReviewController: new PlaceReviewController(
      new ListPlaceReviewsService({} as PlaceReviewRepository),
      new WritePlaceReviewService({} as PlaceReviewRepository, {} as PlaceDetailsRepository),
      new DeletePlaceReviewService({} as PlaceReviewRepository),
      new ListRatedPlacesService({} as PlaceReviewRepository),
    ),
    backfillReviewedPlacesService: new BackfillReviewedPlacesService({} as PlaceReviewRepository, {} as PlaceDetailsRepository),
    placeAnswerController: new PlaceAnswerController(
      new GetPlaceAnswersService({} as PlaceAnswerRepository),
      new GetOwnPlaceAnswersService({} as PlaceAnswerRepository),
      new AnswerPlaceQuestionService(
        {} as PlaceAnswerRepository,
        {} as PlaceDetailsRepository,
        new GetPlaceAnswersService({} as PlaceAnswerRepository),
      ),
    ),
    nearbyPlaceController: new NearbyPlaceController(
      new ListNearbyPlacesService({} as NearbyPlaceRepository, {} as PlaceReviewRepository),
    ),
    assistantController: new AssistantController(
      new ContinueAssistantConversationService(null, new DailyAssistantBudget(10)),
      new TranscribeSpeechService(null, new DailyAssistantBudget(10)),
      new SynthesizeSpeechService(null, new DailyAssistantBudget(10)),
      new CreateRealtimeSessionService(null, new DailyAssistantBudget(10)),
      new SearchWebService(null, new DailyAssistantBudget(10)),
    ),
    passwordResetController: new PasswordResetController(
      new RequestPasswordResetService(
        userAccountRepository,
        passwordResetRepository,
        passwordResetTokenProvider,
        new UnconfiguredEmailSender(false),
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
    ),
    purgeExpiredPasswordResetsService: new PurgeExpiredPasswordResetsService(passwordResetRepository),
    purgeExpiredSessionsService: new PurgeExpiredSessionsService(authSessionRepository),
    communityController: new CommunityController(
      new CreatePhysicalObstacleService(communityRepository),
      new RevisePhysicalObstacleService(communityRepository),
      new FindObstacleLocationCandidatesService(new EmptyStreetNetworkRepository()),
      new ListCommunityObstaclesService(communityRepository),
      new GetCommunityObstacleService(communityRepository),
      new VotePhysicalObstacleService(communityRepository),
      new RemovePhysicalObstacleVoteService(communityRepository),
      new GetCommunityProfileService(communityRepository),
      new StoreObstacleEvidenceService({} as EvidenceStorage, new SharpImageMetadataRemover()),
    ),
    routeController: new RouteController(
      new RoutePlanningService(
        new EmptyStreetNetworkRepository(),
        new AccessibleRouteFinder(),
        new AccessibilityCostPolicyFactory(),
      ),
      new RouteManeuverBuilder(),
    ),
    authController: new AuthController(
      new RegisterUserService(userAccountRepository, passwordHasher, sessionIssuer),
      new LoginUserService(userAccountRepository, passwordHasher, sessionIssuer),
      new RefreshSessionService(
        authSessionRepository,
        userAccountRepository,
        accessTokenProvider,
        refreshTokenProvider,
        environment.REFRESH_TOKEN_TTL_DAYS,
      ),
      new LogoutSessionService(authSessionRepository, refreshTokenProvider),
      new LogoutAllSessionsService(authSessionRepository),
      new GetCurrentUserService(userAccountRepository),
      new UpdateAccessibilityNeedsService(userAccountRepository),
      new DeleteAccountService(userAccountRepository, passwordHasher, {} as EvidenceStorage),
      new RefreshTokenCookieManager(false),
    ),
    authenticationMiddleware: new AuthenticationMiddleware(accessTokenProvider),
  };
}

class InMemoryUserAccountRepository implements UserAccountRepository {
  private readonly users: UserAccount[] = [];
  public lastCreatedUser: UserAccount | null = null;
  public readonly evidenceImageUrlsByUser = new Map<string, readonly string[]>();

  public async findById(userId: string): Promise<UserAccount | null> {
    return this.users.find((user: UserAccount): boolean => user.id === userId) ?? null;
  }

  public async findByEmail(email: string): Promise<UserAccount | null> {
    return this.users.find((user: UserAccount): boolean => user.email === email) ?? null;
  }

  public async create(
    data: CreateUserAccountData,
  ): Promise<UserAccount | null> {
    if (await this.findByEmail(data.email)) {
      return null;
    }

    const now = new Date();
    const user = new UserAccount({
      id: `user-${this.users.length + 1}`,
      ...data,
      createdAt: now,
      updatedAt: now,
    });
    this.users.push(user);
    this.lastCreatedUser = user;
    return user;
  }

  public async updateStoredNeeds(
    userId: string,
    storedNeeds: StoredAccessibilityNeeds | null,
  ): Promise<UserAccount | null> {
    const index = this.users.findIndex((user: UserAccount): boolean => user.id === userId);
    const current = this.users[index];
    if (current === undefined) return null;
    const updated = new UserAccount({ ...current, storedNeeds, updatedAt: new Date() });
    this.users[index] = updated;
    return updated;
  }

  public async updatePasswordHash(userId: string, passwordHash: string): Promise<boolean> {
    const index = this.users.findIndex((user: UserAccount): boolean => user.id === userId);
    const current = this.users[index];
    if (current === undefined) return false;
    this.users[index] = new UserAccount({ ...current, passwordHash, updatedAt: new Date() });
    return true;
  }

  public async delete(userId: string): Promise<DeletedAccountData | null> {
    const index = this.users.findIndex((user: UserAccount): boolean => user.id === userId);
    if (index < 0) return null;
    this.users.splice(index, 1);
    return { evidenceImageUrls: this.evidenceImageUrlsByUser.get(userId) ?? [] };
  }
}

class InMemoryAuthSessionRepository implements AuthSessionRepository {
  private sessions: AuthSession[] = [];

  public async create(data: CreateAuthSessionData): Promise<AuthSession> {
    const now = new Date();
    const session = new AuthSession({
      id: randomUUID(),
      ...data,
      revokedAt: null,
      replacedBySessionId: null,
      createdAt: now,
      lastUsedAt: now,
    });
    this.sessions.push(session);
    return session;
  }

  public async findByRefreshTokenHash(refreshTokenHash: string): Promise<AuthSession | null> {
    return this.sessions.find((session: AuthSession): boolean => session.refreshTokenHash === refreshTokenHash) ?? null;
  }

  public async rotate(data: RotateAuthSessionData): Promise<AuthSession | null> {
    const current = this.sessions.find((session: AuthSession): boolean =>
      session.id === data.currentSessionId && !session.isRevoked,
    );
    if (current === undefined) {
      return null;
    }

    const replacement = await this.create(data.replacement);
    this.revokeWhere((session: AuthSession): boolean => session.id === current.id, data.rotatedAt);
    return replacement;
  }

  public async revokeByRefreshTokenHash(refreshTokenHash: string, revokedAt: Date): Promise<void> {
    this.revokeWhere((session: AuthSession): boolean => session.refreshTokenHash === refreshTokenHash, revokedAt);
  }

  public async revokeSessionFamily(sessionFamilyId: string, revokedAt: Date): Promise<void> {
    this.revokeWhere((session: AuthSession): boolean => session.sessionFamilyId === sessionFamilyId, revokedAt);
  }

  public async revokeAllForUser(userId: string, revokedAt: Date): Promise<void> {
    this.revokeWhere((session: AuthSession): boolean => session.userId === userId, revokedAt);
  }

  public async deleteExpiredBefore(instant: Date): Promise<number> {
    const before = this.sessions.length;
    this.sessions = this.sessions.filter((session: AuthSession): boolean => session.expiresAt >= instant);
    return before - this.sessions.length;
  }

  private revokeWhere(matches: (session: AuthSession) => boolean, revokedAt: Date): void {
    this.sessions = this.sessions.map((session: AuthSession): AuthSession =>
      matches(session) && !session.isRevoked
        ? new AuthSession({ ...session, revokedAt, lastUsedAt: revokedAt })
        : session,
    );
  }
}

class EmptyStreetNetworkRepository implements StreetNetworkRepository {
  public async getStreetGraph(): Promise<StreetGraph> {
    return new StreetGraph([]);
  }
}

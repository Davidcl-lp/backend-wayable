import {
  CommunityObstacleView,
  CommunityProfile,
  CommunityRepository,
  GeographicBounds,
} from "../../repositories/CommunityRepository.js";
import { CommunityResourceNotFoundError } from "../../errors/CommunityErrors.js";

export class ListCommunityObstaclesService {
  public constructor(private readonly repository: CommunityRepository) {}
  public execute(
    bounds: GeographicBounds,
    currentUserId?: string,
  ): Promise<readonly CommunityObstacleView[]> {
    return this.repository.findObstaclesWithin(bounds, currentUserId);
  }
}

export class GetCommunityObstacleService {
  public constructor(private readonly repository: CommunityRepository) {}
  public async execute(
    obstacleId: string,
    currentUserId?: string,
  ): Promise<CommunityObstacleView> {
    const obstacle = await this.repository.findObstacleById(obstacleId, currentUserId);
    if (obstacle === null) throw new CommunityResourceNotFoundError();
    return obstacle;
  }
}

export class GetCommunityProfileService {
  public constructor(private readonly repository: CommunityRepository) {}
  public execute(userId: string): Promise<CommunityProfile> {
    return this.repository.getCommunityProfile(userId);
  }
}

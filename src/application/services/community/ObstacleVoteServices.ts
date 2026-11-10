import { CommunityActionForbiddenError } from "../../errors/CommunityErrors.js";
import {
  CommunityObstacleView,
  CommunityRepository,
  RecordObstacleVote,
} from "../../repositories/CommunityRepository.js";

export class VotePhysicalObstacleService {
  public constructor(private readonly repository: CommunityRepository) {}

  public async execute(record: RecordObstacleVote): Promise<CommunityObstacleView> {
    const obstacle = await this.repository.findObstacleById(record.obstacleId, record.userId);
    if (obstacle === null) {
      throw new CommunityActionForbiddenError("The obstacle does not exist.");
    }
    if (obstacle.obstacle.data.authorId === record.userId) {
      throw new CommunityActionForbiddenError("Authors cannot vote on their own obstacles.");
    }
    return this.repository.recordVote(record);
  }
}

export class RemovePhysicalObstacleVoteService {
  public constructor(private readonly repository: CommunityRepository) {}
  public execute(obstacleId: string, userId: string): Promise<CommunityObstacleView> {
    return this.repository.removeVote(obstacleId, userId);
  }
}

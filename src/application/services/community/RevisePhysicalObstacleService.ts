import { CommunityActionForbiddenError, CommunityResourceNotFoundError } from "../../errors/CommunityErrors.js";
import { CommunityObstacleView, CommunityRepository, RevisePhysicalObstacleRecord } from "../../repositories/CommunityRepository.js";
import { PhysicalObstacle } from "../../../domain/models/PhysicalObstacle.js";

export class RevisePhysicalObstacleService {
  public constructor(private readonly repository: CommunityRepository) {}

  public async execute(record: RevisePhysicalObstacleRecord): Promise<CommunityObstacleView> {
    const current = await this.repository.findObstacleById(record.obstacleId, record.editorId);
    if (current === null) throw new CommunityResourceNotFoundError();
    if (current.obstacle.data.authorId !== record.editorId) {
      throw new CommunityActionForbiddenError("Only the author can revise an obstacle report.");
    }
    new PhysicalObstacle({
      ...current.obstacle.data,
      ...record,
      status: "pending",
      confidence: 0.5,
      revision: current.obstacle.data.revision + 1,
      updatedAt: new Date(),
    });
    return this.repository.reviseObstacle(record);
  }
}

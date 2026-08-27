import {
  CommunityObstacleView,
  CommunityRepository,
  CreatePhysicalObstacleRecord,
} from "../../repositories/CommunityRepository.js";
import { PhysicalObstacle } from "../../../domain/models/PhysicalObstacle.js";

export class CreatePhysicalObstacleService {
  public constructor(private readonly communityRepository: CommunityRepository) {}

  public async execute(
    record: Omit<CreatePhysicalObstacleRecord, "authorWeightAtCreation">,
  ): Promise<CommunityObstacleView> {
    const profile = await this.communityRepository.getCommunityProfile(record.authorId);
    this.validate(record, profile.weight);
    return this.communityRepository.createObstacle({
      ...record,
      authorWeightAtCreation: profile.weight,
    });
  }

  private validate(
    record: Omit<CreatePhysicalObstacleRecord, "authorWeightAtCreation">,
    authorWeight: number,
  ): void {
    const now = new Date();
    new PhysicalObstacle({
      ...record,
      id: "validation",
      status: "pending",
      confidence: 0.5,
      authorWeightAtCreation: authorWeight,
      authorDisplayName: "Validation user",
      revision: 1,
      evidenceImageUrls: record.evidence === undefined ? [] : [record.evidence.imageUrl],
      createdAt: now,
      updatedAt: now,
    });
  }
}

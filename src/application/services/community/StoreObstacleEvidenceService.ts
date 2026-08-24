import {
  EvidenceFile,
  EvidenceStorage,
  StoredEvidence,
} from "../../storage/EvidenceStorage.js";

export class StoreObstacleEvidenceService {
  public constructor(
    private readonly evidenceStorage: EvidenceStorage,
  ) {}

  public async execute(file: EvidenceFile): Promise<StoredEvidence> {
    return this.evidenceStorage.saveObstacleImage(file);
  }
}

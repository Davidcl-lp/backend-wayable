import {
  EvidenceFile,
  EvidenceStorage,
  ImageMetadataRemover,
  StoredEvidence,
} from "../../storage/EvidenceStorage.js";

export class StoreObstacleEvidenceService {
  public constructor(
    private readonly evidenceStorage: EvidenceStorage,
    private readonly metadataRemover: ImageMetadataRemover,
  ) {}

  public async execute(file: EvidenceFile): Promise<StoredEvidence> {
    const cleanFile = await this.metadataRemover.removeMetadata(file);
    return this.evidenceStorage.saveObstacleImage(cleanFile);
  }
}

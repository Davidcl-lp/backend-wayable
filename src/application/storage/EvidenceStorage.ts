export interface StoredEvidence {
  readonly imageUrl: string;
  readonly mimeType: string;
}

export interface EvidenceFile {
  readonly bytes: Uint8Array;
  readonly mimeType: string;
  readonly originalName: string;
}

export interface EvidenceStorage {
  saveObstacleImage(file: EvidenceFile): Promise<StoredEvidence>;
  deleteObstacleImage(imageUrl: string): Promise<void>;
}

export interface ImageMetadataRemover {
  removeMetadata(file: EvidenceFile): Promise<EvidenceFile>;
}

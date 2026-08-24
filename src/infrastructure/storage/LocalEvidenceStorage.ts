import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import {
  EvidenceFile,
  EvidenceStorage,
  StoredEvidence,
} from "../../application/storage/EvidenceStorage.js";

export class LocalEvidenceStorage implements EvidenceStorage {
  public constructor(
    private readonly uploadDirectory: string,
    private readonly publicApiUrl: string,
  ) {}

  public async saveObstacleImage(file: EvidenceFile): Promise<StoredEvidence> {
    await mkdir(this.uploadDirectory, { recursive: true });
    const extension = this.safeExtension(file.originalName, file.mimeType);
    const fileName = `${randomUUID()}${extension}`;
    await writeFile(join(this.uploadDirectory, fileName), file.bytes);
    return {
      imageUrl: `${this.publicApiUrl.replace(/\/$/, "")}/uploads/${fileName}`,
      mimeType: file.mimeType,
    };
  }

  public async deleteObstacleImage(imageUrl: string): Promise<void> {
    const prefix = `${this.publicApiUrl.replace(/\/$/, "")}/uploads/`;
    if (!imageUrl.startsWith(prefix)) return;
    const fileName = basename(imageUrl.slice(prefix.length));
    await rm(join(this.uploadDirectory, fileName), { force: true });
  }

  private safeExtension(originalName: string, mimeType: string): string {
    const extensionByMimeType: Readonly<Record<string, string>> = {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp",
    };
    return extensionByMimeType[mimeType] ?? extname(originalName).toLowerCase();
  }
}

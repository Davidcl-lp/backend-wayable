import { randomUUID } from "node:crypto";
import {
  EvidenceFile,
  EvidenceStorage,
  StoredEvidence,
} from "../../application/storage/EvidenceStorage.js";

export class SupabaseEvidenceStorage implements EvidenceStorage {
  public constructor(
    private readonly supabaseUrl: string,
    private readonly serviceRoleKey: string,
    private readonly bucket: string,
  ) {}

  public async saveObstacleImage(file: EvidenceFile): Promise<StoredEvidence> {
    const extension = file.mimeType === "image/png" ? "png" : file.mimeType === "image/webp" ? "webp" : "jpg";
    const objectPath = `obstacles/${randomUUID()}.${extension}`;
    const response = await fetch(
      `${this.supabaseUrl}/storage/v1/object/${this.bucket}/${objectPath}`,
      {
        method: "POST",
        headers: {
          apikey: this.serviceRoleKey,
          Authorization: `Bearer ${this.serviceRoleKey}`,
          "Content-Type": file.mimeType,
          "x-upsert": "false",
        },
        body: Buffer.from(file.bytes),
      },
    );
    if (!response.ok) {
      throw new Error(`Evidence storage responded with HTTP ${response.status}.`);
    }
    return {
      imageUrl: `${this.publicObjectPrefix()}${objectPath}`,
      mimeType: file.mimeType,
    };
  }

  public async deleteObstacleImage(imageUrl: string): Promise<void> {
    const prefix = this.publicObjectPrefix();
    if (!imageUrl.startsWith(prefix)) return;
    const objectPath = imageUrl.slice(prefix.length);
    const response = await fetch(
      `${this.supabaseUrl}/storage/v1/object/${this.bucket}`,
      {
        method: "DELETE",
        headers: {
          apikey: this.serviceRoleKey,
          Authorization: `Bearer ${this.serviceRoleKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prefixes: [objectPath] }),
      },
    );
    if (!response.ok) {
      throw new Error(`Evidence storage responded with HTTP ${response.status}.`);
    }
  }

  private publicObjectPrefix(): string {
    return `${this.supabaseUrl}/storage/v1/object/public/${this.bucket}/`;
  }
}

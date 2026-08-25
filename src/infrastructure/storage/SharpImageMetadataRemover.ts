import sharp from "sharp";
import { InvalidCommunityRequestError } from "../../application/errors/CommunityErrors.js";
import {
  EvidenceFile,
  ImageMetadataRemover,
} from "../../application/storage/EvidenceStorage.js";

export class SharpImageMetadataRemover implements ImageMetadataRemover {
  public async removeMetadata(file: EvidenceFile): Promise<EvidenceFile> {
    try {
      const image = sharp(file.bytes, { failOn: "error" }).rotate();
      const bytes = await this.encode(image, file.mimeType).toBuffer();
      return { ...file, bytes };
    } catch {
      throw new InvalidCommunityRequestError("The image could not be read.");
    }
  }

  private encode(image: sharp.Sharp, mimeType: string): sharp.Sharp {
    if (mimeType === "image/png") return image.png();
    if (mimeType === "image/webp") return image.webp({ quality: 85 });
    return image.jpeg({ quality: 85, mozjpeg: true });
  }
}

import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { InvalidCommunityRequestError } from "../../src/application/errors/CommunityErrors.js";
import { SharpImageMetadataRemover } from "../../src/infrastructure/storage/SharpImageMetadataRemover.js";

describe("SharpImageMetadataRemover", (): void => {
  it("removes EXIF metadata such as the camera and GPS data from a photo", async (): Promise<void> => {
    const photoWithExif = await sharp({
      create: { width: 8, height: 4, channels: 3, background: "#336699" },
    })
      .jpeg()
      .withExif({ IFD0: { Make: "PhoneMaker", Model: "Phone 1" } })
      .toBuffer();
    expect((await sharp(photoWithExif).metadata()).exif).toBeDefined();

    const cleaned = await new SharpImageMetadataRemover().removeMetadata({
      bytes: photoWithExif,
      mimeType: "image/jpeg",
      originalName: "barrier.jpg",
    });

    const metadata = await sharp(cleaned.bytes).metadata();
    expect(metadata.exif).toBeUndefined();
    expect(metadata.format).toBe("jpeg");
    expect([metadata.width, metadata.height]).toEqual([8, 4]);
  });

  it("rejects bytes that are not a readable image", async (): Promise<void> => {
    await expect(
      new SharpImageMetadataRemover().removeMetadata({
        bytes: new TextEncoder().encode("not an image"),
        mimeType: "image/png",
        originalName: "fake.png",
      }),
    ).rejects.toBeInstanceOf(InvalidCommunityRequestError);
  });
});

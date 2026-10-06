import { z } from "zod";
import {
  PlacePhotoProvider,
  PlacePhotoReference,
} from "../../application/repositories/PlaceDetailsRepository.js";
import { PlacePhoto } from "../../domain/models/PlaceDetails.js";

const userAgent = "Wayable/1.0 (https://gowayable.app; privacidad@gowayable.app)";
const thumbnailWidth = 800;

const wikidataSchema = z.object({
  entities: z.record(
    z.string(),
    z.object({
      claims: z.record(
        z.string(),
        z.array(z.object({ mainsnak: z.object({ datavalue: z.object({ value: z.unknown() }).optional() }) })),
      ).optional(),
    }),
  ),
});

const imageInfoSchema = z.object({
  query: z.object({
    pages: z.record(
      z.string(),
      z.object({
        imageinfo: z.array(
          z.object({
            thumburl: z.string().url().optional(),
            url: z.string().url(),
            descriptionurl: z.string().url(),
            mime: z.string().optional(),
            extmetadata: z.record(z.string(), z.object({ value: z.unknown() })).optional(),
          }),
        ).optional(),
      }),
    ),
  }).optional(),
});

export class WikimediaPhotoProvider implements PlacePhotoProvider {
  public async findPhoto(reference: PlacePhotoReference): Promise<PlacePhoto | null> {
    const fileName =
      reference.commonsFileName ??
      (reference.wikidataItemId === undefined
        ? undefined
        : await this.findWikidataImage(reference.wikidataItemId));
    return fileName === undefined ? null : this.describeCommonsFile(fileName);
  }

  private async findWikidataImage(itemId: string): Promise<string | undefined> {
    const body = await this.getJson(
      `https://www.wikidata.org/wiki/Special:EntityData/${encodeURIComponent(itemId)}.json`,
    );
    const entities = wikidataSchema.parse(body).entities;
    const value = entities[itemId]?.claims?.["P18"]?.[0]?.mainsnak.datavalue?.value;
    return typeof value === "string" ? value : undefined;
  }

  private async describeCommonsFile(fileName: string): Promise<PlacePhoto | null> {
    const parameters = new URLSearchParams({
      action: "query",
      format: "json",
      titles: `File:${fileName}`,
      prop: "imageinfo",
      iiprop: "url|mime|extmetadata",
      iiurlwidth: String(thumbnailWidth),
      iiextmetadatafilter: "Artist|LicenseShortName",
      origin: "*",
    });
    const body = await this.getJson(`https://commons.wikimedia.org/w/api.php?${parameters}`);
    const pages = imageInfoSchema.parse(body).query?.pages ?? {};
    const info = Object.values(pages)[0]?.imageinfo?.[0];
    if (info === undefined || (info.mime !== undefined && !info.mime.startsWith("image/"))) {
      return null;
    }

    const author = this.plainText(info.extmetadata?.["Artist"]?.value);
    const license = this.plainText(info.extmetadata?.["LicenseShortName"]?.value);
    return {
      imageUrl: this.withoutQuery(info.thumburl ?? info.url),
      sourcePageUrl: info.descriptionurl,
      ...(author === undefined ? {} : { author }),
      ...(license === undefined ? {} : { license }),
    };
  }

  private async getJson(url: string): Promise<unknown> {
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": userAgent },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      throw new Error(`Wikimedia responded with HTTP ${response.status}.`);
    }
    return response.json();
  }

  private withoutQuery(imageUrl: string): string {
    const url = new URL(imageUrl);
    url.search = "";
    return url.toString();
  }

  private plainText(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const text = value.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
    return text.length > 0 ? text.slice(0, 200) : undefined;
  }
}

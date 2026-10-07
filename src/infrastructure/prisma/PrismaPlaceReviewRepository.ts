import { Prisma, PrismaClient } from "@prisma/client";
import {
  PlaceReviewPage,
  PlaceReviewRepository,
  SavePlaceReviewData,
} from "../../application/repositories/PlaceReviewRepository.js";
import {
  AccessibilityRating,
  PlaceReview,
  PlaceReviewSummary,
  ReviewedPlaceSnapshot,
} from "../../domain/models/PlaceReview.js";

type ReviewWithAuthor = Prisma.PlaceReviewGetPayload<{
  include: { user: { select: { displayName: true } } };
}>;

const withAuthor = { user: { select: { displayName: true } } } as const;

export class PrismaPlaceReviewRepository implements PlaceReviewRepository {
  public constructor(private readonly prismaClient: PrismaClient) {}

  public async save(data: SavePlaceReviewData): Promise<PlaceReview> {
    const values = {
      accessibilityRating: data.rating.value,
      comment: data.comment,
    };
    const [review] = await this.prismaClient.$transaction([
      this.prismaClient.placeReview.upsert({
        where: { placeId_userId: { placeId: data.placeId, userId: data.authorId } },
        create: { placeId: data.placeId, userId: data.authorId, ...values },
        update: values,
        include: withAuthor,
      }),
    ]);
    return this.toDomain(review);
  }

  public async delete(placeId: string, authorId: string): Promise<boolean> {
    const result = await this.prismaClient.placeReview.deleteMany({
      where: { placeId, userId: authorId },
    });
    return result.count > 0;
  }

  public async summarize(placeId: string): Promise<PlaceReviewSummary> {
    const aggregate = await this.prismaClient.placeReview.aggregate({
      where: { placeId },
      _count: { _all: true },
      _avg: { accessibilityRating: true },
    });
    const average = aggregate._avg.accessibilityRating;
    return {
      reviewCount: aggregate._count._all,
      averageRating: average === null ? null : Math.round(average * 10) / 10,
    };
  }

  public async summarizeMany(placeIds: readonly string[]): Promise<Map<string, PlaceReviewSummary>> {
    const summaries = new Map<string, PlaceReviewSummary>();
    if (placeIds.length === 0) return summaries;
    const groups = await this.prismaClient.placeReview.groupBy({
      by: ["placeId"],
      where: { placeId: { in: [...placeIds] } },
      _count: { _all: true },
      _avg: { accessibilityRating: true },
    });
    for (const group of groups) {
      const average = group._avg.accessibilityRating;
      summaries.set(group.placeId, {
        reviewCount: group._count._all,
        averageRating: average === null ? null : Math.round(average * 10) / 10,
      });
    }
    return summaries;
  }

  public async list(placeId: string, limit: number, cursor: string | null): Promise<PlaceReviewPage> {
    const rows = await this.prismaClient.placeReview.findMany({
      where: { placeId },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor === null ? {} : { cursor: { id: cursor }, skip: 1 }),
      include: withAuthor,
    });
    const page = rows.slice(0, limit);
    return {
      reviews: page.map((row: ReviewWithAuthor): PlaceReview => this.toDomain(row)),
      nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
    };
  }

  private toDomain(row: ReviewWithAuthor): PlaceReview {
    return {
      id: row.id,
      placeId: row.placeId,
      authorId: row.userId,
      authorDisplayName: row.user.displayName,
      rating: AccessibilityRating.of(row.accessibilityRating),
      comment: row.comment,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}

import { PrismaClient } from "@prisma/client";
import { PlaceAnswerKey, PlaceAnswerRepository } from "../../application/repositories/PlaceAnswerRepository.js";
import {
  isPlaceAccessibilityQuestionId,
  OwnPlaceAnswers,
  placeAccessibilityQuestionIds,
  PlaceQuestionTally,
} from "../../domain/models/PlaceAccessibilityQuestion.js";

export class PrismaPlaceAnswerRepository implements PlaceAnswerRepository {
  public constructor(private readonly prismaClient: PrismaClient) {}

  public async save(key: PlaceAnswerKey, answer: boolean | null): Promise<void> {
    if (answer === null) {
      await this.prismaClient.placeAccessibilityAnswer.deleteMany({ where: key });
      return;
    }
    await this.prismaClient.placeAccessibilityAnswer.upsert({
      where: { placeId_userId_questionId: key },
      create: { ...key, answer },
      update: { answer },
    });
  }

  public async tally(placeId: string): Promise<PlaceQuestionTally[]> {
    const groups = await this.prismaClient.placeAccessibilityAnswer.groupBy({
      by: ["questionId", "answer"],
      where: { placeId },
      _count: { _all: true },
    });
    const counts = new Map<string, { yes: number; no: number }>();
    for (const group of groups) {
      const count = counts.get(group.questionId) ?? { yes: 0, no: 0 };
      if (group.answer) count.yes += group._count._all;
      else count.no += group._count._all;
      counts.set(group.questionId, count);
    }
    return placeAccessibilityQuestionIds.flatMap((questionId): PlaceQuestionTally[] => {
      const count = counts.get(questionId);
      return count === undefined ? [] : [{ questionId, ...count }];
    });
  }

  public async countRespondents(placeId: string): Promise<number> {
    const respondents = await this.prismaClient.placeAccessibilityAnswer.findMany({
      where: { placeId },
      distinct: ["userId"],
      select: { userId: true },
    });
    return respondents.length;
  }

  public async findOwn(placeId: string, userId: string): Promise<OwnPlaceAnswers> {
    const rows = await this.prismaClient.placeAccessibilityAnswer.findMany({
      where: { placeId, userId },
      select: { questionId: true, answer: true },
    });
    const answers: OwnPlaceAnswers = {};
    for (const row of rows) {
      if (isPlaceAccessibilityQuestionId(row.questionId)) answers[row.questionId] = row.answer;
    }
    return answers;
  }
}

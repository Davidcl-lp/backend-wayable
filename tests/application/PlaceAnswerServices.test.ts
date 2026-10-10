import { describe, expect, it } from "vitest";
import { InvalidPlaceAnswerError, PlaceNotFoundError } from "../../src/application/errors/PlaceErrors.js";
import { PlaceAnswerKey, PlaceAnswerRepository } from "../../src/application/repositories/PlaceAnswerRepository.js";
import { FoundPlace, PlaceDetailsRepository } from "../../src/application/repositories/PlaceDetailsRepository.js";
import {
  AnswerPlaceQuestionService,
  GetOwnPlaceAnswersService,
  GetPlaceAnswersService,
} from "../../src/application/services/PlaceAnswerServices.js";
import { GeoCoordinate } from "../../src/domain/models/GeoCoordinate.js";
import {
  OwnPlaceAnswers,
  placeAccessibilityQuestionIds,
  PlaceQuestionTally,
} from "../../src/domain/models/PlaceAccessibilityQuestion.js";

interface AnswerServices {
  readonly answer: AnswerPlaceQuestionService;
  readonly own: GetOwnPlaceAnswersService;
}

function createServices(knownPlaceIds: readonly string[]): AnswerServices {
  const repository = new InMemoryPlaceAnswerRepository();
  const summary = new GetPlaceAnswersService(repository);
  return {
    answer: new AnswerPlaceQuestionService(repository, new KnownPlaces(knownPlaceIds), summary),
    own: new GetOwnPlaceAnswersService(repository),
  };
}

describe("place accessibility answers", (): void => {
  it("counts one answer per person and question, replacing changed answers", async (): Promise<void> => {
    const { answer } = createServices(["node-1"]);

    await answer.execute({ placeId: "node-1", userId: "ana", questionId: "hearing_loop", answer: false });
    await answer.execute({ placeId: "node-1", userId: "ana", questionId: "hearing_loop", answer: true });
    await answer.execute({ placeId: "node-1", userId: "luis", questionId: "hearing_loop", answer: true });
    const summary = await answer.execute({ placeId: "node-1", userId: "luis", questionId: "visual_alerts", answer: false });

    expect(summary.respondentCount).toBe(2);
    expect(summary.questions).toEqual([
      { questionId: "visual_alerts", yes: 0, no: 1 },
      { questionId: "hearing_loop", yes: 2, no: 0 },
    ]);
  });

  it("withdraws an answer when the person no longer knows", async (): Promise<void> => {
    const { answer, own } = createServices(["node-1"]);

    await answer.execute({ placeId: "node-1", userId: "ana", questionId: "step_free_entrance", answer: true });
    const summary = await answer.execute({ placeId: "node-1", userId: "ana", questionId: "step_free_entrance", answer: null });

    expect(summary).toEqual({ respondentCount: 0, questions: [] });
    expect(await own.execute("node-1", "ana")).toEqual({});
  });

  it("returns only the person's own answers", async (): Promise<void> => {
    const { answer, own } = createServices(["node-1"]);

    await answer.execute({ placeId: "node-1", userId: "ana", questionId: "accessible_toilet", answer: true });
    await answer.execute({ placeId: "node-1", userId: "luis", questionId: "accessible_toilet", answer: false });

    expect(await own.execute("node-1", "ana")).toEqual({ accessible_toilet: true });
  });

  it("rejects unknown questions and places that are not on the map", async (): Promise<void> => {
    const { answer } = createServices(["node-1"]);

    await expect(
      answer.execute({ placeId: "node-1", userId: "ana", questionId: "has_wifi", answer: true }),
    ).rejects.toBeInstanceOf(InvalidPlaceAnswerError);
    await expect(
      answer.execute({ placeId: "node-404", userId: "ana", questionId: "hearing_loop", answer: true }),
    ).rejects.toBeInstanceOf(PlaceNotFoundError);
  });
});

class KnownPlaces implements PlaceDetailsRepository {
  public constructor(private readonly placeIds: readonly string[]) {}

  public async findById(placeId: string): Promise<FoundPlace | null> {
    if (!this.placeIds.includes(placeId)) return null;
    return {
      details: {
        id: placeId,
        name: "Sitio",
        coordinate: new GeoCoordinate(28.1, -15.4),
        openingHours: null,
        accessibility: { entrance: "unknown", toilets: "unknown" },
      },
      photoReference: null,
    };
  }
}

class InMemoryPlaceAnswerRepository implements PlaceAnswerRepository {
  private readonly answers = new Map<string, PlaceAnswerKey & { readonly answer: boolean }>();

  public async save(key: PlaceAnswerKey, answer: boolean | null): Promise<void> {
    const id = `${key.placeId}|${key.userId}|${key.questionId}`;
    if (answer === null) this.answers.delete(id);
    else this.answers.set(id, { ...key, answer });
  }

  public async tally(placeId: string): Promise<PlaceQuestionTally[]> {
    const rows = [...this.answers.values()].filter((row): boolean => row.placeId === placeId);
    return placeAccessibilityQuestionIds.flatMap((questionId): PlaceQuestionTally[] => {
      const forQuestion = rows.filter((row): boolean => row.questionId === questionId);
      if (forQuestion.length === 0) return [];
      const yes = forQuestion.filter((row): boolean => row.answer).length;
      return [{ questionId, yes, no: forQuestion.length - yes }];
    });
  }

  public async countRespondents(placeId: string): Promise<number> {
    const rows = [...this.answers.values()].filter((row): boolean => row.placeId === placeId);
    return new Set(rows.map((row): string => row.userId)).size;
  }

  public async findOwn(placeId: string, userId: string): Promise<OwnPlaceAnswers> {
    const own: OwnPlaceAnswers = {};
    for (const row of this.answers.values()) {
      if (row.placeId === placeId && row.userId === userId) own[row.questionId] = row.answer;
    }
    return own;
  }
}

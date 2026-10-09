import { InvalidPlaceAnswerError, PlaceNotFoundError } from "../errors/PlaceErrors.js";
import { PlaceAnswerRepository } from "../repositories/PlaceAnswerRepository.js";
import { PlaceDetailsRepository } from "../repositories/PlaceDetailsRepository.js";
import {
  isPlaceAccessibilityQuestionId,
  OwnPlaceAnswers,
  PlaceQuestionTally,
} from "../../domain/models/PlaceAccessibilityQuestion.js";

export interface PlaceAnswersSummary {
  readonly respondentCount: number;
  readonly questions: readonly PlaceQuestionTally[];
}

export class GetPlaceAnswersService {
  public constructor(private readonly answerRepository: PlaceAnswerRepository) {}

  public async execute(placeId: string): Promise<PlaceAnswersSummary> {
    const [respondentCount, questions] = await Promise.all([
      this.answerRepository.countRespondents(placeId),
      this.answerRepository.tally(placeId),
    ]);
    return { respondentCount, questions };
  }
}

export class GetOwnPlaceAnswersService {
  public constructor(private readonly answerRepository: PlaceAnswerRepository) {}

  public execute(placeId: string, userId: string): Promise<OwnPlaceAnswers> {
    return this.answerRepository.findOwn(placeId, userId);
  }
}

export interface AnswerPlaceQuestionRequest {
  readonly placeId: string;
  readonly userId: string;
  readonly questionId: string;
  readonly answer: boolean | null;
}

export class AnswerPlaceQuestionService {
  public constructor(
    private readonly answerRepository: PlaceAnswerRepository,
    private readonly placeDetailsRepository: PlaceDetailsRepository,
    private readonly getPlaceAnswersService: GetPlaceAnswersService,
  ) {}

  public async execute(request: AnswerPlaceQuestionRequest): Promise<PlaceAnswersSummary> {
    const questionId = request.questionId;
    if (!isPlaceAccessibilityQuestionId(questionId)) {
      throw new InvalidPlaceAnswerError("Unknown accessibility question");
    }
    const place = await this.placeDetailsRepository.findById(request.placeId);
    if (place === null) {
      throw new PlaceNotFoundError();
    }
    await this.answerRepository.save(
      { placeId: request.placeId, userId: request.userId, questionId },
      request.answer,
    );
    return this.getPlaceAnswersService.execute(request.placeId);
  }
}

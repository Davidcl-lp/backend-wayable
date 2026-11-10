import {
  OwnPlaceAnswers,
  PlaceAccessibilityQuestionId,
  PlaceQuestionTally,
} from "../../domain/models/PlaceAccessibilityQuestion.js";

export interface PlaceAnswerKey {
  readonly placeId: string;
  readonly userId: string;
  readonly questionId: PlaceAccessibilityQuestionId;
}

export interface PlaceAnswerRepository {
  save(key: PlaceAnswerKey, answer: boolean | null): Promise<void>;
  tally(placeId: string): Promise<PlaceQuestionTally[]>;
  countRespondents(placeId: string): Promise<number>;
  findOwn(placeId: string, userId: string): Promise<OwnPlaceAnswers>;
}

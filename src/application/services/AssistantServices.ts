import { AssistantMessage, AssistantTurnRequest } from "../assistant/AssistantConversation.js";
import { AssistantAppContext } from "../assistant/AssistantConversation.js";
import { buildAssistantInstructions, buildRealtimeAssistantInstructions } from "../assistant/assistantInstructions.js";
import { assistantTools } from "../assistant/assistantTools.js";
import {
  AssistantVoice,
  LanguageModel,
  RealtimeSession,
  RealtimeSessionProvider,
  realtimeVoices,
  SpeechTranscriber,
  SynthesizedSpeech,
  TextToSpeech,
  WebSearcher,
} from "../assistant/LanguageModel.js";
import { AssistantQuotaExceededError, AssistantUnavailableError } from "../errors/AssistantErrors.js";

export class DailyAssistantBudget {
  private day = "";
  private used = 0;

  public constructor(
    private readonly dailyLimit: number,
    private readonly now: () => Date = (): Date => new Date(),
  ) {}

  public consume(): void {
    const today = this.now().toISOString().slice(0, 10);
    if (today !== this.day) {
      this.day = today;
      this.used = 0;
    }
    if (this.used >= this.dailyLimit) throw new AssistantQuotaExceededError();
    this.used += 1;
  }
}

export class ContinueAssistantConversationService {
  public constructor(
    private readonly languageModel: LanguageModel | null,
    private readonly budget: DailyAssistantBudget,
  ) {}

  public get isAvailable(): boolean {
    return this.languageModel !== null;
  }

  public async execute(request: AssistantTurnRequest): Promise<AssistantMessage> {
    if (this.languageModel === null) throw new AssistantUnavailableError();
    this.budget.consume();

    return this.languageModel.complete({
      instructions: buildAssistantInstructions(request.context),
      messages: request.messages,
      tools: assistantTools,
    });
  }
}

export interface TranscribeSpeechRequest {
  readonly audio: Buffer;
  readonly mimeType: string;
}

export class TranscribeSpeechService {
  public constructor(
    private readonly transcriber: SpeechTranscriber | null,
    private readonly budget: DailyAssistantBudget,
  ) {}

  public async execute(request: TranscribeSpeechRequest): Promise<string> {
    if (this.transcriber === null) throw new AssistantUnavailableError();
    this.budget.consume();

    const text = await this.transcriber.transcribe({ ...request, language: "es" });
    return text.trim();
  }
}

export interface SynthesizeSpeechRequest {
  readonly text: string;
  readonly voice: AssistantVoice;
}

export class SynthesizeSpeechService {
  public constructor(
    private readonly textToSpeech: TextToSpeech | null,
    private readonly budget: DailyAssistantBudget,
  ) {}

  public async execute(request: SynthesizeSpeechRequest): Promise<SynthesizedSpeech> {
    if (this.textToSpeech === null) throw new AssistantUnavailableError();
    this.budget.consume();
    return this.textToSpeech.synthesize({ text: request.text.trim(), voice: request.voice });
  }
}

export class SearchWebService {
  public constructor(
    private readonly searcher: WebSearcher | null,
    private readonly budget: DailyAssistantBudget,
  ) {}

  public async execute(request: { readonly query: string }): Promise<string> {
    if (this.searcher === null) throw new AssistantUnavailableError();
    this.budget.consume();
    this.budget.consume();
    return (await this.searcher.search(request.query.trim())).trim();
  }
}

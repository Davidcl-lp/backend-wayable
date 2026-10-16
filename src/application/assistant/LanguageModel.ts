import { AssistantMessage, ConversationMessage } from "./AssistantConversation.js";

export interface AssistantToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly parameters: Readonly<Record<string, unknown>>;
}

export interface LanguageModelRequest {
  readonly instructions: string;
  readonly messages: readonly ConversationMessage[];
  readonly tools: readonly AssistantToolDefinition[];
}

export interface LanguageModel {
  complete(request: LanguageModelRequest): Promise<AssistantMessage>;
}

export interface SpeechTranscriptionRequest {
  readonly audio: Buffer;
  readonly mimeType: string;
  readonly language: string;
}

export const assistantVoices = ["marin", "cedar", "coral", "nova", "sage"] as const;
export type AssistantVoice = (typeof assistantVoices)[number];

export interface SpeechSynthesisRequest {
  readonly text: string;
  readonly voice: AssistantVoice;
}

export interface SynthesizedSpeech {
  readonly audio: Buffer;
  readonly mimeType: string;
}

export interface TextToSpeech {
  synthesize(request: SpeechSynthesisRequest): Promise<SynthesizedSpeech>;
}

export const realtimeVoices = ["marin", "cedar", "coral", "sage"] as const satisfies readonly AssistantVoice[];

export interface RealtimeSessionRequest {
  readonly instructions: string;
  readonly tools: readonly AssistantToolDefinition[];
  readonly voice: AssistantVoice;
}

export interface RealtimeSession {
  readonly clientSecret: string;
  readonly expiresAt: number;
  readonly model: string;
}

export interface RealtimeSessionProvider {
  createSession(request: RealtimeSessionRequest): Promise<RealtimeSession>;
}

export interface WebSearcher {
  search(query: string): Promise<string>;
}

export interface SpeechTranscriber {
  transcribe(request: SpeechTranscriptionRequest): Promise<string>;
}

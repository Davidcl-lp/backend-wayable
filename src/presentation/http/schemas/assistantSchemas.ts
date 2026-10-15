import { z } from "zod";
import { assistantVoices } from "../../../application/assistant/LanguageModel.js";

const maximumTextLength = 6_000;
const maximumMessages = 40;

const toolCallSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().min(1).max(64),
  arguments: z.string().max(maximumTextLength),
});

const conversationMessageSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("user"), content: z.string().trim().min(1).max(maximumTextLength) }),
  z.object({
    role: z.literal("assistant"),
    content: z.string().max(maximumTextLength).nullable(),
    toolCalls: z.array(toolCallSchema).max(10),
  }),
  z.object({
    role: z.literal("tool"),
    toolCallId: z.string().min(1).max(100),
    content: z.string().max(maximumTextLength),
  }),
]);

const shortText = z.string().max(200);

const appContextSchema = z.object({
    screen: shortText,
    isSignedIn: z.boolean(),
    accessibilityProfiles: z.array(shortText).max(5),
    origin: shortText.nullable(),
    destination: shortText.nullable(),
    hasRoute: z.boolean(),
    navigationMode: z.enum(["planning", "active", "arrived"]),
});

export const assistantTurnRequestSchema = z.object({
  messages: z.array(conversationMessageSchema).min(1).max(maximumMessages),
  context: appContextSchema,
});

export const webSearchRequestSchema = z.object({
  query: z.string().trim().min(3).max(300),
});

export interface WebSearchResponseBody {
  readonly answer: string;
}

export const realtimeSessionRequestSchema = z.object({
  voice: z.enum(assistantVoices),
  context: appContextSchema,
});

export interface RealtimeSessionResponseBody {
  readonly clientSecret: string;
  readonly expiresAt: number;
  readonly model: string;
}

export const speechRequestSchema = z.object({
  text: z.string().trim().min(1).max(600),
  voice: z.enum(assistantVoices),
});

export type AssistantTurnRequestBody = z.infer<typeof assistantTurnRequestSchema>;

export interface AssistantTurnResponseBody {
  readonly message: {
    readonly role: "assistant";
    readonly content: string | null;
    readonly toolCalls: readonly { readonly id: string; readonly name: string; readonly arguments: string }[];
  };
}

export interface AssistantStatusResponseBody {
  readonly available: boolean;
  readonly realtime: boolean;
}

export interface TranscriptionResponseBody {
  readonly text: string;
}

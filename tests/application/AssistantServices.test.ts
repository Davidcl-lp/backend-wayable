import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AssistantAppContext,
  AssistantMessage,
} from "../../src/application/assistant/AssistantConversation.js";
import { assistantTools } from "../../src/application/assistant/assistantTools.js";
import {
  LanguageModel,
  LanguageModelRequest,
  SpeechTranscriber,
  SpeechTranscriptionRequest,
} from "../../src/application/assistant/LanguageModel.js";
import {
  AssistantQuotaExceededError,
  AssistantUnavailableError,
} from "../../src/application/errors/AssistantErrors.js";
import {
  ContinueAssistantConversationService,
  DailyAssistantBudget,
  TranscribeSpeechService,
} from "../../src/application/services/AssistantServices.js";
import {
  OpenAiChatLanguageModel,
  OpenAiSpeechTranscriber,
} from "../../src/infrastructure/openai/OpenAiAssistantClients.js";
import { assistantTurnRequestSchema, } from "../../src/presentation/http/schemas/assistantSchemas.js";

const context: AssistantAppContext = {
  screen: "explore",
  isSignedIn: false,
  accessibilityProfiles: ["visual_impairment"],
  origin: null,
  destination: "Playa de Las Canteras",
  hasRoute: false,
  navigationMode: "planning",
};

class RecordingLanguageModel implements LanguageModel {
  public lastRequest: LanguageModelRequest | null = null;

  public complete(request: LanguageModelRequest): Promise<AssistantMessage> {
    this.lastRequest = request;
    return Promise.resolve({ role: "assistant", content: "Vale.", toolCalls: [] });
  }
}

class FixedTranscriber implements SpeechTranscriber {
  public lastRequest: SpeechTranscriptionRequest | null = null;

  public transcribe(request: SpeechTranscriptionRequest): Promise<string> {
    this.lastRequest = request;
    return Promise.resolve("  quiero ir a la playa  ");
  }
}

afterEach((): void => {
  vi.unstubAllGlobals();
});

describe("assistant conversation", (): void => {
  it("is unavailable without a configured model", async (): Promise<void> => {
    const service = new ContinueAssistantConversationService(null, new DailyAssistantBudget(10));

    expect(service.isAvailable).toBe(false);
    await expect(
      service.execute({ messages: [{ role: "user", content: "Hola" }], context }),
    ).rejects.toBeInstanceOf(AssistantUnavailableError);
  });

  it("sends every tool and the app state to the model", async (): Promise<void> => {
    const model = new RecordingLanguageModel();
    const service = new ContinueAssistantConversationService(model, new DailyAssistantBudget(10));

    const reply = await service.execute({ messages: [{ role: "user", content: "¿Dónde estoy?" }], context });

    expect(reply.content).toBe("Vale.");
    expect(model.lastRequest?.tools).toBe(assistantTools);
    expect(model.lastRequest?.instructions).toContain("\"destination\":\"Playa de Las Canteras\"");
    expect(model.lastRequest?.instructions).toContain("Nunca pidas, repitas ni guardes contraseñas");
  });

  it("stops calling the model once the daily budget is spent and resets the next day", async (): Promise<void> => {
    let now = new Date("2026-10-17T10:00:00Z");
    const budget = new DailyAssistantBudget(2, (): Date => now);
    const service = new ContinueAssistantConversationService(new RecordingLanguageModel(), budget);
    const request = { messages: [{ role: "user" as const, content: "Hola" }], context };

    await service.execute(request);
    await service.execute(request);
    await expect(service.execute(request)).rejects.toBeInstanceOf(AssistantQuotaExceededError);

    now = new Date("2026-10-18T00:00:01Z");
    await expect(service.execute(request)).resolves.toMatchObject({ content: "Vale." });
  });

  it("transcribes in Spanish and trims the text", async (): Promise<void> => {
    const transcriber = new FixedTranscriber();
    const service = new TranscribeSpeechService(transcriber, new DailyAssistantBudget(10));

    const text = await service.execute({ audio: Buffer.from([1, 2, 3]), mimeType: "audio/webm" });

    expect(text).toBe("quiero ir a la playa");
    expect(transcriber.lastRequest?.language).toBe("es");
  });

  it("declares unique tool names", (): void => {
    const names = assistantTools.map((tool): string => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("OpenAI adapters", (): void => {
  const settings = { apiKey: "test-key", baseUrl: "https://example.test/v1" };

  it("maps the conversation and tool calls to Chat Completions and back", async (): Promise<void> => {
    const fetchMock = vi.fn(
      (_url: string, _init: RequestInit): Promise<Response> =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: null,
                    tool_calls: [
                      { id: "call_2", type: "function", function: { name: "plan_route", arguments: "{}" } },
                    ],
                  },
                },
              ],
            }),
            { status: 200 },
          ),
        ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const model = new OpenAiChatLanguageModel(settings, "gpt-test");

    const reply = await model.complete({
      instructions: "Instrucciones",
      tools: assistantTools.slice(0, 1),
      messages: [
        { role: "user", content: "Llévame a la playa" },
        {
          role: "assistant",
          content: null,
          toolCalls: [{ id: "call_1", name: "search_places", arguments: "{\"query\":\"playa\"}" }],
        },
        { role: "tool", toolCallId: "call_1", content: "[]" },
      ],
    });

    expect(reply.toolCalls).toEqual([{ id: "call_2", name: "plan_route", arguments: "{}" }]);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://example.test/v1/chat/completions");
    const body = JSON.parse(String(init?.body)) as {
      model: string;
      reasoning_effort: string;
      messages: { role: string; tool_call_id?: string; tool_calls?: unknown[] }[];
    };
    expect(body.model).toBe("gpt-test");
    expect(body.reasoning_effort).toBe("none");
    expect(body.messages.map((message): string => message.role)).toEqual(["system", "user", "assistant", "tool"]);
    expect(body.messages[2]?.tool_calls).toHaveLength(1);
    expect(body.messages[3]?.tool_call_id).toBe("call_1");
  });

  it("reports the provider as unavailable on an error status without exposing its body", async (): Promise<void> => {
    vi.stubGlobal(
      "fetch",
      vi.fn((): Promise<Response> => Promise.resolve(new Response("{\"error\":\"secret details\"}", { status: 429 }))),
    );
    const transcriber = new OpenAiSpeechTranscriber(settings, "transcribe-test");

    const result = transcriber.transcribe({ audio: Buffer.from([1]), mimeType: "audio/webm", language: "es" });

    await expect(result).rejects.toBeInstanceOf(AssistantUnavailableError);
    await expect(result).rejects.not.toHaveProperty("message", expect.stringContaining("secret"));
  });
});

describe("assistant request validation", (): void => {
  it("rejects histories that are too long", (): void => {
    const messages = Array.from({ length: 41 }, () => ({ role: "user", content: "Hola" }));
    expect(assistantTurnRequestSchema.safeParse({ messages, context }).success).toBe(false);
  });

  it("accepts a conversation with tool results", (): void => {
    const result = assistantTurnRequestSchema.safeParse({
      context,
      messages: [
        { role: "user", content: "Hola" },
        { role: "assistant", content: null, toolCalls: [{ id: "c1", name: "get_app_state", arguments: "{}" }] },
        { role: "tool", toolCallId: "c1", content: "{\"screen\":\"explore\"}" },
      ],
    });
    expect(result.success).toBe(true);
  });
});


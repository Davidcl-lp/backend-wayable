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
  CreateRealtimeSessionService,
  DailyAssistantBudget,
  SearchWebService,
  SynthesizeSpeechService,
  TranscribeSpeechService,
} from "../../src/application/services/AssistantServices.js";
import {
  OpenAiChatLanguageModel,
  OpenAiRealtimeSessionProvider,
  OpenAiSpeechTranscriber,
  OpenAiTextToSpeech,
  OpenAiWebSearcher,
} from "../../src/infrastructure/openai/OpenAiAssistantClients.js";
import { assistantTurnRequestSchema, speechRequestSchema } from "../../src/presentation/http/schemas/assistantSchemas.js";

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

describe("assistant speech", (): void => {
  it("is unavailable without a configured voice", async (): Promise<void> => {
    const service = new SynthesizeSpeechService(null, new DailyAssistantBudget(10));
    await expect(service.execute({ text: "Hola", voice: "marin" })).rejects.toBeInstanceOf(AssistantUnavailableError);
  });

  it("asks OpenAI for MP3 speech with the chosen voice and a Spanish accent", async (): Promise<void> => {
    const fetchMock = vi.fn(
      (_url: string, _init: RequestInit): Promise<Response> =>
        Promise.resolve(new Response(new Uint8Array([1, 2, 3]), { status: 200 })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const service = new SynthesizeSpeechService(
      new OpenAiTextToSpeech({ apiKey: "k", baseUrl: "https://example.test/v1" }, "tts-test"),
      new DailyAssistantBudget(10),
    );

    const speech = await service.execute({ text: "  Gira a la derecha.  ", voice: "coral" });

    expect(speech.mimeType).toBe("audio/mpeg");
    expect([...speech.audio]).toEqual([1, 2, 3]);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://example.test/v1/audio/speech");
    const body = JSON.parse(String(init?.body)) as Record<string, string>;
    expect(body).toMatchObject({ model: "tts-test", voice: "coral", input: "Gira a la derecha.", response_format: "mp3" });
    expect(body.instructions).toContain("español de España");
  });

  it("only accepts the offered voices and short texts", (): void => {
    expect(speechRequestSchema.safeParse({ text: "Hola", voice: "marin" }).success).toBe(true);
    expect(speechRequestSchema.safeParse({ text: "Hola", voice: "robot" }).success).toBe(false);
    expect(speechRequestSchema.safeParse({ text: "a".repeat(601), voice: "marin" }).success).toBe(false);
  });
});

describe("live voice sessions", (): void => {
  it("is unavailable without a configured realtime model", async (): Promise<void> => {
    const service = new CreateRealtimeSessionService(null, new DailyAssistantBudget(10));
    expect(service.isAvailable).toBe(false);
    await expect(service.execute({ voice: "marin", context })).rejects.toBeInstanceOf(AssistantUnavailableError);
  });

  it("creates a short-lived secret with the tools, live instructions and an interruptible turn detection", async (): Promise<void> => {
    const fetchMock = vi.fn(
      (_url: string, _init: RequestInit): Promise<Response> =>
        Promise.resolve(Response.json({ value: "ek_test", expires_at: 1_900_000_000 })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const service = new CreateRealtimeSessionService(
      new OpenAiRealtimeSessionProvider({ apiKey: "k", baseUrl: "https://example.test/v1" }, "realtime-test", "stt-test"),
      new DailyAssistantBudget(10),
    );

    const session = await service.execute({ voice: "nova", context });

    expect(session).toEqual({ clientSecret: "ek_test", expiresAt: 1_900_000_000, model: "realtime-test" });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://example.test/v1/realtime/client_secrets");
    const body = JSON.parse(String(init?.body)) as {
      session: {
        model: string;
        instructions: string;
        tools: { name: string }[];
        audio: { output: { voice: string }; input: { turn_detection: { interrupt_response: boolean } } };
      };
    };
    expect(body.session.model).toBe("realtime-test");
    expect(body.session.audio.output.voice).toBe("marin");
    expect(body.session.audio.input.turn_detection.interrupt_response).toBe(true);
    expect(body.session.instructions).toContain("Conversación en directo");
    expect(body.session.instructions).toContain("Playa de Las Canteras");
    expect(body.session.tools.map((tool) => tool.name)).toEqual(assistantTools.map((tool) => tool.name));
  });

  it("counts a live session as several requests of the daily budget", async (): Promise<void> => {
    vi.stubGlobal("fetch", (): Promise<Response> => Promise.resolve(Response.json({ value: "ek", expires_at: 1 })));
    const service = new CreateRealtimeSessionService(
      new OpenAiRealtimeSessionProvider({ apiKey: "k", baseUrl: "https://example.test/v1" }, "m", "t"),
      new DailyAssistantBudget(7),
    );
    await service.execute({ voice: "marin", context });
    await expect(service.execute({ voice: "marin", context })).rejects.toBeInstanceOf(AssistantQuotaExceededError);
  });
});

describe("web search", (): void => {
  it("is unavailable without a configured model", async (): Promise<void> => {
    const service = new SearchWebService(null, new DailyAssistantBudget(10));
    await expect(service.execute({ query: "tiempo mañana" })).rejects.toBeInstanceOf(AssistantUnavailableError);
  });

  it("asks the Responses API with web search near the Canary Islands and returns speakable text", async (): Promise<void> => {
    const fetchMock = vi.fn(
      (_url: string, _init: RequestInit): Promise<Response> =>
        Promise.resolve(
          Response.json({
            output: [
              { type: "web_search_call" },
              { type: "message", content: [{ type: "output_text", text: "Cierra a las diez de la noche【1】. ([spar.es](https://spar.es/?utm_source=openai))" }] },
            ],
          }),
        ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const service = new SearchWebService(
      new OpenAiWebSearcher({ apiKey: "k", baseUrl: "https://example.test/v1" }, "search-test"),
      new DailyAssistantBudget(10),
    );

    const answer = await service.execute({ query: "  ¿A qué hora cierra el Spar?  " });

    expect(answer).toBe("Cierra a las diez de la noche.");
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://example.test/v1/responses");
    const body = JSON.parse(String(init?.body)) as {
      model: string;
      input: string;
      tools: { type: string; user_location: { region: string } }[];
    };
    expect(body.model).toBe("search-test");
    expect(body.input).toBe("¿A qué hora cierra el Spar?");
    expect(body.tools[0]).toMatchObject({ type: "web_search", user_location: { region: "Canarias" } });
  });
});

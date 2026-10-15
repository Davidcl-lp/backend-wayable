import { z } from "zod";
import {
  AssistantMessage,
  AssistantToolCall,
  ConversationMessage,
} from "../../application/assistant/AssistantConversation.js";
import {
  LanguageModel,
  LanguageModelRequest,
  RealtimeSession,
  RealtimeSessionProvider,
  RealtimeSessionRequest,
  SpeechSynthesisRequest,
  SpeechTranscriber,
  SpeechTranscriptionRequest,
  SynthesizedSpeech,
  TextToSpeech,
  WebSearcher,
} from "../../application/assistant/LanguageModel.js";
import { AssistantUnavailableError } from "../../application/errors/AssistantErrors.js";

export interface OpenAiSettings {
  readonly apiKey: string;
  readonly baseUrl: string;
}

const requestTimeoutMilliseconds = 30_000;

const chatCompletionSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable().optional(),
          tool_calls: z
            .array(
              z.object({
                id: z.string(),
                type: z.literal("function"),
                function: z.object({ name: z.string(), arguments: z.string() }),
              }),
            )
            .optional(),
        }),
      }),
    )
    .min(1),
});

type OpenAiChatMessage =
  | { readonly role: "system" | "user"; readonly content: string }
  | {
      readonly role: "assistant";
      readonly content: string | null;
      readonly tool_calls?: readonly {
        readonly id: string;
        readonly type: "function";
        readonly function: { readonly name: string; readonly arguments: string };
      }[];
    }
  | { readonly role: "tool"; readonly tool_call_id: string; readonly content: string };

export class OpenAiChatLanguageModel implements LanguageModel {
  public constructor(
    private readonly settings: OpenAiSettings,
    private readonly model: string,
  ) {}

  public async complete(request: LanguageModelRequest): Promise<AssistantMessage> {
    const body = {
      model: this.model,
      reasoning_effort: "none",
      max_completion_tokens: 600,
      messages: [
        { role: "system", content: request.instructions },
        ...request.messages.map(toOpenAiMessage),
      ] satisfies OpenAiChatMessage[],
      tools: request.tools.map((tool) => ({
        type: "function",
        function: { name: tool.name, description: tool.description, parameters: tool.parameters },
      })),
    };
    const json = await postJson(this.settings, "/chat/completions", body);
    const message = chatCompletionSchema.parse(json).choices[0]?.message;
    if (message === undefined) throw new AssistantUnavailableError();

    return {
      role: "assistant",
      content: message.content ?? null,
      toolCalls: (message.tool_calls ?? []).map(
        (toolCall): AssistantToolCall => ({
          id: toolCall.id,
          name: toolCall.function.name,
          arguments: toolCall.function.arguments,
        }),
      ),
    };
  }
}

const transcriptionSchema = z.object({ text: z.string() });

export class OpenAiSpeechTranscriber implements SpeechTranscriber {
  public constructor(
    private readonly settings: OpenAiSettings,
    private readonly model: string,
  ) {}

  public async transcribe(request: SpeechTranscriptionRequest): Promise<string> {
    const form = new FormData();
    form.append("model", this.model);
    form.append("language", request.language);
    form.append(
      "file",
      new Blob([new Uint8Array(request.audio)], { type: request.mimeType }),
      `voz.${extensionFor(request.mimeType)}`,
    );

    const response = await callOpenAi(this.settings, "/audio/transcriptions", { body: form });
    return transcriptionSchema.parse(await response.json()).text;
  }
}

const speechInstructions =
  "Habla en español de España, con acento castellano neutro. Voz cálida, cercana, clara y tranquila, " +
  "a un ritmo pausado, como una persona que acompaña a otra por la calle. Pronuncia bien los nombres de calles.";

export class OpenAiTextToSpeech implements TextToSpeech {
  public constructor(
    private readonly settings: OpenAiSettings,
    private readonly model: string,
  ) {}

  public async synthesize(request: SpeechSynthesisRequest): Promise<SynthesizedSpeech> {
    const response = await callOpenAi(this.settings, "/audio/speech", {
      body: JSON.stringify({
        model: this.model,
        voice: request.voice,
        input: request.text,
        instructions: speechInstructions,
        response_format: "mp3",
      }),
      headers: { "Content-Type": "application/json" },
    });
    return { audio: Buffer.from(await response.arrayBuffer()), mimeType: "audio/mpeg" };
  }
}

const transcriptionVocabulary =
  "Wayable, Pío. Spar, HiperDino, Mercadona, Lidl, guagua, farmacia, aseo adaptado, silla de ruedas, bastón. " +
  "Las Palmas de Gran Canaria, Las Canteras, Mesa y López, Triana, Vegueta, Guanarteme, Alcaravaneras, Santa Catalina, " +
  "Telde, Arucas, Maspalomas, Santa Cruz de Tenerife, La Laguna.";

const responsesSchema = z.object({
  output: z.array(
    z.object({
      type: z.string(),
      content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional(),
    }),
  ),
});

export class OpenAiWebSearcher implements WebSearcher {
  public constructor(
    private readonly settings: OpenAiSettings,
    private readonly model: string,
  ) {}

  public async search(query: string): Promise<string> {
    const json = await postJson(this.settings, "/responses", {
      model: this.model,
      reasoning: { effort: "low" },
      max_output_tokens: 900,
      instructions:
        "Responde en español de España en dos o tres frases cortas que se van a leer en voz alta: " +
        "sin enlaces, sin markdown, sin listas y sin citar fuentes. Da primero el dato que se pide. " +
        "Si no encuentras el dato, dilo en una frase.",
      tools: [
        {
          type: "web_search",
          user_location: { type: "approximate", country: "ES", region: "Canarias", city: "Las Palmas de Gran Canaria" },
        },
      ],
      input: query,
    });
    const answer = responsesSchema
      .parse(json)
      .output.filter((item) => item.type === "message")
      .flatMap((item) => item.content ?? [])
      .filter((part) => part.type === "output_text")
      .map((part) => part.text ?? "")
      .join(" ")
      .replace(/\s*\(\[[^\]]*\]\([^)]*\)\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/【[^】]*】|\[\d+\]/g, "")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
    if (answer === "") throw new AssistantUnavailableError();
    return answer;
  }
}

const clientSecretSchema = z.object({
  value: z.string().min(1),
  expires_at: z.number(),
});

const realtimeSecretSeconds = 600;

export class OpenAiRealtimeSessionProvider implements RealtimeSessionProvider {
  public constructor(
    private readonly settings: OpenAiSettings,
    private readonly model: string,
    private readonly transcriptionModel: string,
  ) {}

  public async createSession(request: RealtimeSessionRequest): Promise<RealtimeSession> {
    const json = await postJson(this.settings, "/realtime/client_secrets", {
      expires_after: { anchor: "created_at", seconds: realtimeSecretSeconds },
      session: {
        type: "realtime",
        model: this.model,
        instructions: request.instructions,
        output_modalities: ["audio"],
        max_output_tokens: 700,
        audio: {
          input: {
            noise_reduction: { type: "near_field" },
            transcription: { model: this.transcriptionModel, language: "es", prompt: transcriptionVocabulary },
            turn_detection: {
              type: "semantic_vad",
              eagerness: "high",
              create_response: true,
              interrupt_response: true,
            },
          },
          output: { voice: request.voice },
        },
        tool_choice: "auto",
        tools: request.tools.map((tool) => ({
          type: "function",
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
        })),
      },
    });
    const secret = clientSecretSchema.parse(json);
    return { clientSecret: secret.value, expiresAt: secret.expires_at, model: this.model };
  }
}

function toOpenAiMessage(message: ConversationMessage): OpenAiChatMessage {
  if (message.role === "user") return { role: "user", content: message.content };
  if (message.role === "tool") {
    return { role: "tool", tool_call_id: message.toolCallId, content: message.content };
  }
  return {
    role: "assistant",
    content: message.content,
    ...(message.toolCalls.length === 0
      ? {}
      : {
          tool_calls: message.toolCalls.map((toolCall) => ({
            id: toolCall.id,
            type: "function" as const,
            function: { name: toolCall.name, arguments: toolCall.arguments },
          })),
        }),
  };
}

function extensionFor(mimeType: string): string {
  if (mimeType.includes("mp4") || mimeType.includes("aac")) return "mp4";
  if (mimeType.includes("ogg")) return "ogg";
  if (mimeType.includes("wav")) return "wav";
  if (mimeType.includes("mpeg")) return "mp3";
  return "webm";
}

async function postJson(settings: OpenAiSettings, path: string, body: unknown): Promise<unknown> {
  const response = await callOpenAi(settings, path, {
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
  return response.json();
}

async function callOpenAi(
  settings: OpenAiSettings,
  path: string,
  init: { readonly body: BodyInit; readonly headers?: Record<string, string> },
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${settings.baseUrl}${path}`, {
      method: "POST",
      body: init.body,
      headers: { Authorization: `Bearer ${settings.apiKey}`, ...init.headers },
      signal: AbortSignal.timeout(requestTimeoutMilliseconds),
    });
  } catch (error: unknown) {
    throw new AssistantUnavailableError({ cause: error });
  }

  if (!response.ok) {
    throw new AssistantUnavailableError({ cause: new Error(`OpenAI responded ${response.status}`) });
  }
  return response;
}

import { z } from "zod";

const developmentAccessTokenSecret =
  "development-only-access-token-secret-change-me";
const optionalNonEmptyString = z.preprocess(
  (value: unknown): unknown => value === "" ? undefined : value,
  z.string().min(1).optional(),
);

const environmentSchema = z
  .object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(8000),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  COOKIE_SECURE: z.preprocess(
    (value: unknown): unknown => value === "" ? undefined : value,
    z.enum(["true", "false"]).optional(),
  ),
  FRONTEND_ORIGIN: z.string().url().default("http://localhost:3000"),
  PUBLIC_API_URL: z.string().url().default("http://localhost:8000"),
  OVERPASS_API_URL: z
    .string()
    .url()
    .default("http://localhost:12345/api/interpreter"),
  OVERPASS_SEARCH_RADIUS_KM: z.coerce.number().positive().default(1),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://postgres:postgres@localhost:5432/wayable"),
  ACCESS_TOKEN_SECRET: z
    .string()
    .min(32)
    .default(developmentAccessTokenSecret),
  ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  TOKEN_ISSUER: z.string().min(1).default("wayable-api"),
  TOKEN_AUDIENCE: z.string().min(1).default("wayable-web"),
  SUPABASE_URL: z.preprocess(
    (value: unknown): unknown => value === "" ? undefined : value,
    z.string().url().optional(),
  ),
  SUPABASE_SERVICE_ROLE_KEY: optionalNonEmptyString,
  SUPABASE_STORAGE_BUCKET: z.string().min(1).default("obstacle-evidence"),
  SMTP_HOST: optionalNonEmptyString,
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: optionalNonEmptyString,
  SMTP_PASSWORD: optionalNonEmptyString,
  EMAIL_FROM: z.string().min(3).default("Wayable <no-reply@gowayable.app>"),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
  OPENAI_API_KEY: optionalNonEmptyString,
  OPENAI_BASE_URL: z.string().url().default("https://api.openai.com/v1"),
  OPENAI_ASSISTANT_MODEL: z.string().min(1).default("gpt-5.4-mini"),
  OPENAI_TRANSCRIPTION_MODEL: z.string().min(1).default("gpt-4o-transcribe"),
  OPENAI_SPEECH_MODEL: z.string().min(1).default("gpt-4o-mini-tts"),
  OPENAI_REALTIME_MODEL: z.string().min(1).default("gpt-realtime-2.1"),
  OPENAI_WEB_SEARCH_MODEL: z.string().min(1).default("gpt-5.4-mini"),
  ASSISTANT_DAILY_REQUEST_LIMIT: z.coerce.number().int().positive().default(3000),
  })
  .superRefine((environment, context): void => {
    if (
      environment.NODE_ENV === "production" &&
      environment.ACCESS_TOKEN_SECRET === developmentAccessTokenSecret
    ) {
      context.addIssue({
        code: "custom",
        path: ["ACCESS_TOKEN_SECRET"],
        message: "A unique access token secret is required in production",
      });
    }
  });

export type Environment = z.infer<typeof environmentSchema>;

export class EnvironmentLoader {
  public load(values: NodeJS.ProcessEnv): Environment {
    return environmentSchema.parse(values);
  }
}

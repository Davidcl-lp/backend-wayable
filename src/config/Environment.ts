import { z } from "zod";

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8000),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  FRONTEND_ORIGIN: z.url().default("http://localhost:3000"),
});

export type Environment = z.infer<typeof environmentSchema>;

export class InvalidEnvironmentError extends Error {
  public constructor(public readonly issues: readonly string[]) {
    super(`Invalid environment configuration: ${issues.join("; ")}`);
    this.name = "InvalidEnvironmentError";
  }
}

export class EnvironmentLoader {
  public load(source: Readonly<Record<string, string | undefined>>): Environment {
    const result = environmentSchema.safeParse(source);
    if (!result.success) {
      throw new InvalidEnvironmentError(
        result.error.issues.map(
          (issue: z.core.$ZodIssue): string => `${issue.path.join(".")}: ${issue.message}`,
        ),
      );
    }
    return result.data;
  }
}

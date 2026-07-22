import { z } from "zod";

const emailSchema = z.string().trim().email().max(254).toLowerCase();
const passwordSchema = z.string().min(12).max(128);

export const registerBodySchema = z.object({
  email: emailSchema,
  displayName: z.string().trim().min(2).max(80),
  password: passwordSchema,
});

export const loginBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export type RegisterBody = z.infer<typeof registerBodySchema>;
export type LoginBody = z.infer<typeof loginBodySchema>;

export interface AuthenticatedUserResponse {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
}

export interface AuthenticationResponse {
  readonly user: AuthenticatedUserResponse;
  readonly accessToken: string;
  readonly accessTokenExpiresAt: string;
}

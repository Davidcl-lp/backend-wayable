import { z } from "zod";
import { userAccessibilityProfileTypes } from "../../../domain/models/UserAccount.js";

const emailSchema = z.string().trim().email().max(254).toLowerCase();
const passwordSchema = z.string().min(12).max(128);
const accessibilityProfilesSchema = z
  .array(z.enum(userAccessibilityProfileTypes))
  .max(userAccessibilityProfileTypes.length)
  .default([]);
const healthDataConsentSchema = z.boolean().default(false);

export const registerBodySchema = z.object({
  confirmsMinimumAge: z.literal(true),
  email: emailSchema,
  displayName: z.string().trim().min(2).max(80),
  password: passwordSchema,
  accessibilityProfiles: accessibilityProfilesSchema,
  healthDataConsent: healthDataConsentSchema,
});

export const updateAccessibilityNeedsBodySchema = z.object({
  accessibilityProfiles: accessibilityProfilesSchema,
  healthDataConsent: healthDataConsentSchema,
});

export const loginBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const requestPasswordResetBodySchema = z.object({
  email: emailSchema,
});

export const confirmPasswordResetBodySchema = z.object({
  token: z.string().min(20).max(200),
  password: passwordSchema,
});

export const deleteAccountBodySchema = z.object({
  password: z.string().min(1).max(128),
});

export type RegisterBody = z.infer<typeof registerBodySchema>;
export type LoginBody = z.infer<typeof loginBodySchema>;
export type UpdateAccessibilityNeedsBody = z.infer<typeof updateAccessibilityNeedsBodySchema>;
export type DeleteAccountBody = z.infer<typeof deleteAccountBodySchema>;
export type RequestPasswordResetBody = z.infer<typeof requestPasswordResetBodySchema>;
export type ConfirmPasswordResetBody = z.infer<typeof confirmPasswordResetBodySchema>;

export interface AuthenticatedUserResponse {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly accessibilityProfiles: readonly string[];
  readonly healthDataConsentGrantedAt: string | null;
  readonly createdAt: string;
}

export interface AuthenticationResponse {
  readonly user: AuthenticatedUserResponse;
  readonly accessToken: string;
  readonly accessTokenExpiresAt: string;
}

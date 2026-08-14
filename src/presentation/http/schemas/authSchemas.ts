import { z } from "zod";
import {
  AccessibilityProfileType,
  accessibilityProfileTypes,
} from "../../../domain/models/AccessibilityProfileType.js";

const emailSchema = z.string().trim().email().max(254).toLowerCase();
const passwordSchema = z.string().min(12).max(128);
const accessibilityProfileSchema = z.enum(accessibilityProfileTypes).nullable();

export const registerBodySchema = z.object({
  email: emailSchema,
  displayName: z.string().trim().min(2).max(80),
  password: passwordSchema,
  accessibilityProfile: accessibilityProfileSchema.default(null),
});

export const updateAccessibilityProfileBodySchema = z.object({
  accessibilityProfile: accessibilityProfileSchema,
});

export const loginBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export type RegisterBody = z.infer<typeof registerBodySchema>;
export type LoginBody = z.infer<typeof loginBodySchema>;
export type UpdateAccessibilityProfileBody = z.infer<
  typeof updateAccessibilityProfileBodySchema
>;

export interface AuthenticatedUserResponse {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly accessibilityProfile: AccessibilityProfileType | null;
  readonly createdAt: string;
}

export interface AuthenticationResponse {
  readonly user: AuthenticatedUserResponse;
  readonly accessToken: string;
  readonly accessTokenExpiresAt: string;
}

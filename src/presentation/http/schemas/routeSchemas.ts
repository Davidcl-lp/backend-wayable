import { z } from "zod";
import { accessibilityProfileTypes } from "../../../domain/models/AccessibilityProfileType.js";
import { accessibilityWarningCodes } from "../../../domain/models/AccessibilityWarning.js";

const coordinateFromQuery = z.coerce.number().finite();

export const routeQuerySchema = z.object({
  originLatitude: coordinateFromQuery.pipe(z.number().min(-90).max(90)),
  originLongitude: coordinateFromQuery.pipe(z.number().min(-180).max(180)),
  destinationLatitude: coordinateFromQuery.pipe(z.number().min(-90).max(90)),
  destinationLongitude: coordinateFromQuery.pipe(z.number().min(-180).max(180)),
  accessibilityProfile: z.enum(accessibilityProfileTypes),
});

export const routeResponseSchema = z.object({
  coordinates: z.array(
    z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]),
  ),
  distanceMeters: z.number().nonnegative(),
  estimatedDurationSeconds: z.number().int().nonnegative(),
  accessibility: z.object({
    profile: z.enum(accessibilityProfileTypes),
    dataCoverage: z.number().min(0).max(1),
    warningCodes: z.array(z.enum(accessibilityWarningCodes)),
    communityObstacleIds: z.array(z.string()),
  }),
});

export type RouteQuery = z.infer<typeof routeQuerySchema>;
export type RouteResponse = z.infer<typeof routeResponseSchema>;

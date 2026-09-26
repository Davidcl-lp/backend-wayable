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

const coordinateTupleSchema = z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]);

const maneuverSchema = z.object({
  type: z.enum(["depart", "continue", "turn", "cross", "steps", "arrive"]),
  direction: z.enum(["straight", "slight_left", "left", "sharp_left", "slight_right", "right", "sharp_right", "u_turn"]),
  coordinate: coordinateTupleSchema,
  bearingDegrees: z.number().min(0).max(360),
  distanceFromStartMeters: z.number().nonnegative(),
  distanceToNextMeters: z.number().nonnegative(),
  pathType: z.string(),
  streetName: z.string().nullable(),
  crossing: z
    .object({
      hasSignals: z.boolean().nullable(),
      hasSoundSignal: z.boolean().nullable(),
      hasTactilePaving: z.boolean().nullable(),
      kerbType: z.string(),
    })
    .nullable(),
  stepCount: z.number().int().nonnegative().nullable(),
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
  maneuvers: z.array(maneuverSchema),
  segmentCoverage: z.array(z.number().min(0).max(1)),
});

export type RouteQuery = z.infer<typeof routeQuerySchema>;
export type RouteResponse = z.infer<typeof routeResponseSchema>;

import { z } from "zod";
import { accessibilityProfileTypes } from "../../../domain/models/AccessibilityProfileType.js";
import { accessibilityWarningCodes } from "../../../domain/models/AccessibilityWarning.js";

const coordinateFromQuery = z.coerce.number().finite();

const accessibilityProfileListSchema = z
  .string()
  .transform((value: string): string[] =>
    value.split(",").map((profile: string): string => profile.trim()).filter(Boolean),
  )
  .pipe(z.array(z.enum(accessibilityProfileTypes)).min(1).max(accessibilityProfileTypes.length));

export const routeQuerySchema = z
  .object({
    originLatitude: coordinateFromQuery.pipe(z.number().min(-90).max(90)),
    originLongitude: coordinateFromQuery.pipe(z.number().min(-180).max(180)),
    destinationLatitude: coordinateFromQuery.pipe(z.number().min(-90).max(90)),
    destinationLongitude: coordinateFromQuery.pipe(z.number().min(-180).max(180)),
    accessibilityProfiles: accessibilityProfileListSchema.optional(),
    accessibilityProfile: z.enum(accessibilityProfileTypes).optional(),
  })
  .transform((query, context) => {
    const profiles =
      query.accessibilityProfiles ??
      (query.accessibilityProfile === undefined ? undefined : [query.accessibilityProfile]);
    if (profiles === undefined) {
      context.addIssue({
        code: "custom",
        path: ["accessibilityProfiles"],
        message: "At least one accessibility profile is required.",
      });
      return z.NEVER;
    }
    return {
      originLatitude: query.originLatitude,
      originLongitude: query.originLongitude,
      destinationLatitude: query.destinationLatitude,
      destinationLongitude: query.destinationLongitude,
      accessibilityProfiles: profiles,
    };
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
    profiles: z.array(z.enum(accessibilityProfileTypes)).min(1),
    dataCoverage: z.number().min(0).max(1),
    warningCodes: z.array(z.enum(accessibilityWarningCodes)),
    communityObstacleIds: z.array(z.string()),
  }),
  maneuvers: z.array(maneuverSchema),
  segmentCoverage: z.array(z.number().min(0).max(1)),
});

export type RouteQuery = z.infer<typeof routeQuerySchema>;
export type RouteResponse = z.infer<typeof routeResponseSchema>;

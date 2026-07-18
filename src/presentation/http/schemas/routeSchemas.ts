import { z } from "zod";

const coordinateFromQuery = z.coerce.number().finite();

export const routeQuerySchema = z.object({
  originLatitude: coordinateFromQuery.pipe(z.number().min(-90).max(90)),
  originLongitude: coordinateFromQuery.pipe(z.number().min(-180).max(180)),
  destinationLatitude: coordinateFromQuery.pipe(z.number().min(-90).max(90)),
  destinationLongitude: coordinateFromQuery.pipe(z.number().min(-180).max(180)),
});

export const routeResponseSchema = z.object({
  coordinates: z.array(
    z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]),
  ),
  distanceMeters: z.number().nonnegative(),
});

export type RouteQuery = z.infer<typeof routeQuerySchema>;
export type RouteResponse = z.infer<typeof routeResponseSchema>;

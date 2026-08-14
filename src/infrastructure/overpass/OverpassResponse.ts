import { z } from "zod";

const overpassGeometrySchema = z.object({
  lat: z.number(),
  lon: z.number(),
});

const overpassWaySchema = z.object({
  type: z.literal("way"),
  id: z.number(),
  nodes: z.array(z.number()),
  geometry: z.array(overpassGeometrySchema),
  tags: z.record(z.string(), z.string()).optional(),
});

const overpassNodeSchema = z.object({
  type: z.literal("node"),
  id: z.number(),
  lat: z.number(),
  lon: z.number(),
  tags: z.record(z.string(), z.string()).optional(),
});

export const overpassResponseSchema = z.object({
  elements: z.array(z.unknown()),
});

export type OverpassResponse = z.infer<typeof overpassResponseSchema>;
export type OverpassWay = z.infer<typeof overpassWaySchema>;
export type OverpassNode = z.infer<typeof overpassNodeSchema>;

export function parseOverpassWay(element: unknown): OverpassWay | undefined {
  const parseResult = overpassWaySchema.safeParse(element);
  return parseResult.success ? parseResult.data : undefined;
}

export function parseOverpassNode(element: unknown): OverpassNode | undefined {
  const parseResult = overpassNodeSchema.safeParse(element);
  return parseResult.success ? parseResult.data : undefined;
}

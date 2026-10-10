import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import {
  ListNearbyPlacesService,
  maximumNearbyRadiusMeters,
} from "../../../application/services/ListNearbyPlacesService.js";
import { GeoCoordinate } from "../../../domain/models/GeoCoordinate.js";
import { NearbyPlace, placeCategoryGroups } from "../../../domain/models/NearbyPlace.js";

const nearbyQuerySchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  group: z.enum(placeCategoryGroups).optional(),
  radius: z.coerce.number().int().min(100).max(maximumNearbyRadiusMeters).optional(),
});

export interface NearbyPlacesResponse {
  readonly places: readonly NearbyPlace[];
}

export class NearbyPlaceController {
  public constructor(private readonly listNearbyPlacesService: ListNearbyPlacesService) {}

  public list = async (
    request: Request,
    response: Response<NearbyPlacesResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = nearbyQuerySchema.parse(request.query);
      const places = await this.listNearbyPlacesService.execute({
        center: new GeoCoordinate(query.latitude, query.longitude),
        group: query.group ?? null,
        ...(query.radius === undefined ? {} : { radiusMeters: query.radius }),
      });
      response.set("Cache-Control", "private, max-age=60");
      response.status(200).json({ places });
    } catch (error: unknown) {
      next(error);
    }
  };
}

import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { GetPlaceDetailsService } from "../../../application/services/GetPlaceDetailsService.js";
import { PlaceDetails } from "../../../domain/models/PlaceDetails.js";

const placeIdSchema = z.string().regex(/^(node|way|relation)-\d{1,15}$/);

export interface PlaceDetailsResponse extends Omit<PlaceDetails, "coordinate"> {
  readonly latitude: number;
  readonly longitude: number;
}

export class PlaceController {
  public constructor(private readonly getPlaceDetailsService: GetPlaceDetailsService) {}

  public getPlaceDetails = async (
    request: Request,
    response: Response<PlaceDetailsResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const placeId = placeIdSchema.parse(request.params["placeId"]);
      const { coordinate, ...details } = await this.getPlaceDetailsService.execute(placeId);
      response.set("Cache-Control", "public, max-age=300");
      response.status(200).json({
        ...details,
        latitude: coordinate.latitude,
        longitude: coordinate.longitude,
      });
    } catch (error: unknown) {
      next(error);
    }
  };
}

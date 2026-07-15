import { NextFunction, Request, Response } from "express";
import { RoutePlanningService } from "../../../application/services/RoutePlanningService.js";
import { GeoCoordinate } from "../../../domain/models/GeoCoordinate.js";
import {
  RouteQuery,
  RouteResponse,
  routeQuerySchema,
  routeResponseSchema,
} from "../schemas/routeSchemas.js";

export class RouteController {
  public constructor(
    private readonly routePlanningService: RoutePlanningService,
  ) {}

  public getRoute = async (
    request: Request,
    response: Response<RouteResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query: RouteQuery = routeQuerySchema.parse(request.query);
      const route = await this.routePlanningService.planRoute({
        origin: new GeoCoordinate(
          query.originLatitude,
          query.originLongitude,
        ),
        destination: new GeoCoordinate(
          query.destinationLatitude,
          query.destinationLongitude,
        ),
      });
      const responseBody: RouteResponse = routeResponseSchema.parse({
        coordinates:
          route?.nodes.map((node) => node.coordinate.toTuple()) ?? [],
        distanceMeters: route?.distanceMeters ?? 0,
      });

      response.status(200).json(responseBody);
    } catch (error: unknown) {
      next(error);
    }
  };
}

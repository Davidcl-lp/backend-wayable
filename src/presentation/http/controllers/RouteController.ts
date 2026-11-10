import { NextFunction, Request, Response } from "express";
import { RoutePlanningService } from "../../../application/services/RoutePlanningService.js";
import { AccessibilityNeeds } from "../../../domain/models/AccessibilityNeeds.js";
import { GeoCoordinate } from "../../../domain/models/GeoCoordinate.js";
import { RouteManeuver } from "../../../domain/models/RouteManeuver.js";
import { RouteManeuverBuilder } from "../../../domain/services/RouteManeuverBuilder.js";
import {
  RouteQuery,
  RouteResponse,
  routeQuerySchema,
  routeResponseSchema,
} from "../schemas/routeSchemas.js";

export class RouteController {
  public constructor(
    private readonly routePlanningService: RoutePlanningService,
    private readonly maneuverBuilder: RouteManeuverBuilder,
  ) {}

  public getRoute = async (
    request: Request,
    response: Response<RouteResponse>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query: RouteQuery = routeQuerySchema.parse(request.query);
      const accessibilityNeeds = AccessibilityNeeds.of(query.accessibilityProfiles);
      const route = await this.routePlanningService.planRoute({
        origin: new GeoCoordinate(
          query.originLatitude,
          query.originLongitude,
        ),
        destination: new GeoCoordinate(
          query.destinationLatitude,
          query.destinationLongitude,
        ),
        accessibilityNeeds,
      });
      const distanceMeters = route?.distanceMeters ?? 0;
      const responseBody: RouteResponse = routeResponseSchema.parse({
        coordinates:
          route?.nodes.map((node) => node.coordinate.toTuple()) ?? [],
        distanceMeters,
        estimatedDurationSeconds: route?.estimatedDurationSeconds ?? 0,
        accessibility: {
          profiles: accessibilityNeeds.profiles,
          dataCoverage: route?.dataCoverage ?? 0,
          warningCodes: route?.warningCodes ?? [],
          communityObstacleIds: route?.communityObstacleIds ?? [],
        },
        segmentCoverage:
          route?.segmentDataCoverage.map((coverage: number): number => Math.round(coverage * 100) / 100) ?? [],
        maneuvers:
          route === undefined
            ? []
            : this.maneuverBuilder.build(route.nodes, route.segments).map(toManeuverResponse),
      });

      response.status(200).json(responseBody);
    } catch (error: unknown) {
      next(error);
    }
  };

}

function toManeuverResponse(maneuver: RouteManeuver): RouteResponse["maneuvers"][number] {
  return {
    type: maneuver.type,
    direction: maneuver.direction,
    coordinate: [maneuver.coordinate.latitude, maneuver.coordinate.longitude],
    bearingDegrees: Math.round(maneuver.bearingDegrees),
    distanceFromStartMeters: Math.round(maneuver.distanceFromStartMeters),
    distanceToNextMeters: Math.round(maneuver.distanceToNextMeters),
    pathType: maneuver.pathType,
    streetName: maneuver.streetName ?? null,
    crossing:
      maneuver.crossing === undefined
        ? null
        : {
            hasSignals: maneuver.crossing.hasSignals ?? null,
            hasSoundSignal: maneuver.crossing.hasSoundSignal ?? null,
            hasTactilePaving: maneuver.crossing.hasTactilePaving ?? null,
            kerbType: maneuver.crossing.kerbType,
          },
    stepCount: maneuver.stepCount ?? null,
  };
}

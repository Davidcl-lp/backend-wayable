import { StreetNetworkRepository } from "../repositories/StreetNetworkRepository.js";
import { AccessibleRoute } from "../../domain/models/AccessibleRoute.js";
import { AccessibilityProfileType } from "../../domain/models/AccessibilityProfileType.js";
import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import { AccessibilityCostPolicyFactory } from "../../domain/services/accessibility/AccessibilityCostPolicyFactory.js";
import { AccessibleRouteFinder } from "../../domain/services/AccessibleRouteFinder.js";

export interface RoutePlanningRequest {
  readonly origin: GeoCoordinate;
  readonly destination: GeoCoordinate;
  readonly accessibilityProfile: AccessibilityProfileType;
}

export class RoutePlanningService {
  public constructor(
    private readonly streetNetworkRepository: StreetNetworkRepository,
    private readonly accessibleRouteFinder: AccessibleRouteFinder,
    private readonly costPolicyFactory: AccessibilityCostPolicyFactory,
  ) {}

  public async planRoute(
    request: RoutePlanningRequest,
  ): Promise<AccessibleRoute | undefined> {
    const graph = await this.streetNetworkRepository.getStreetGraph(
      request.origin,
      request.destination,
    );
    const originNode = graph.findClosestNode(request.origin);
    const destinationNode = graph.findClosestNode(request.destination);

    if (originNode === undefined || destinationNode === undefined) {
      return undefined;
    }

    return this.accessibleRouteFinder.findRoute(
      graph,
      originNode,
      destinationNode,
      this.costPolicyFactory.create(request.accessibilityProfile),
    );
  }
}

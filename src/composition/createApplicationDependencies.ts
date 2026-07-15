import { RoutePlanningService } from "../application/services/RoutePlanningService.js";
import { Environment } from "../config/Environment.js";
import { AccessibleRouteFinder } from "../domain/services/AccessibleRouteFinder.js";
import { OverpassStreetGraphMapper } from "../infrastructure/overpass/OverpassStreetGraphMapper.js";
import { OverpassStreetNetworkRepository } from "../infrastructure/repositories/OverpassStreetNetworkRepository.js";
import { RouteController } from "../presentation/http/controllers/RouteController.js";

export interface ApplicationDependencies {
  readonly routeController: RouteController;
}

export function createApplicationDependencies(
  environment: Environment,
): ApplicationDependencies {
  const streetNetworkRepository = new OverpassStreetNetworkRepository(
    environment.OVERPASS_API_URL,
    environment.OVERPASS_SEARCH_RADIUS_KM,
    new OverpassStreetGraphMapper(),
  );
  const routePlanningService = new RoutePlanningService(
    streetNetworkRepository,
    new AccessibleRouteFinder(),
  );

  return {
    routeController: new RouteController(routePlanningService),
  };
}

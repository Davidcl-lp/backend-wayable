import { Router } from "express";
import { RouteController } from "../controllers/RouteController.js";

export function createRouteRouter(routeController: RouteController): Router {
  const routeRouter = Router();

  routeRouter.get("/", routeController.getRoute);

  return routeRouter;
}

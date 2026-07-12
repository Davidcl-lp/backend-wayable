import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Express, Request, Response } from "express";
import { Environment } from "./config/Environment.js";
import { createAuthRouter } from "./presentation/http/routes/createAuthRouter.js";
import { errorHandler } from "./presentation/http/middleware/errorHandler.js";
import { createNearbyNodesRouter } from "./presentation/http/routes/createNearbyNodesRouter.js";
import { createRouteRouter } from "./presentation/http/routes/createRouteRouter.js";

interface HealthResponseBody {
  readonly status: "ok";
}

export function createApp(environment: Environment): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", environment.TRUST_PROXY_HOPS);
  app.use(
    cors({
      origin: environment.FRONTEND_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "32kb" }));
  app.use(cookieParser());

  app.get(
    "/health",
    (_request: Request, response: Response<HealthResponseBody>): void => {
      response.status(200).json({ status: "ok" });
    },
  );
  app.use("/nodes/nearby", createNearbyNodesRouter());
  app.use("/route", createRouteRouter(environment));
  app.use("/api/auth", createAuthRouter(environment))
  app.use(errorHandler);;

  return app;
}

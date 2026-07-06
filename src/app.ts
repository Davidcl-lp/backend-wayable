import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Express } from "express";
import { Environment } from "./config/Environment.js";
import { createAuthRouter } from "./presentation/http/routes/createAuthRouter.js";
import { createHealthRouter } from "./presentation/http/routes/createHealthRouter.js";
import { createNearbyNodesRouter } from "./presentation/http/routes/createNearbyNodesRouter.js";
import { createRouteRouter } from "./presentation/http/routes/createRouteRouter.js";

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

  app.use("/health", createHealthRouter());
  app.use("/nodes/nearby", createNearbyNodesRouter());
  app.use("/route", createRouteRouter());
  app.use("/api/auth", createAuthRouter());

  return app;
}

import cors from "cors";
import cookieParser from "cookie-parser";
import express, { Express, Request, Response } from "express";
import { join } from "node:path";
import { ApplicationDependencies } from "./composition/createApplicationDependencies.js";
import { Environment } from "./config/Environment.js";
import { errorHandler } from "./presentation/http/middleware/errorHandler.js";
import { createRouteRouter } from "./presentation/http/routes/createRouteRouter.js";
import { createAuthRouter } from "./presentation/http/routes/createAuthRouter.js";
import { createPlaceRouter } from "./presentation/http/routes/createPlaceRouter.js";
import { createCommunityRouter } from "./presentation/http/routes/createCommunityRouter.js";
import { createAssistantRouter } from "./presentation/http/routes/createAssistantRouter.js";

interface HealthResponseBody {
  readonly status: "ok";
}

export function createApp(
  environment: Environment,
  dependencies: ApplicationDependencies,
): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", environment.TRUST_PROXY_HOPS);
  app.use(
    cors({
      origin: environment.FRONTEND_ORIGIN,
      credentials: true,
    }),
  );
  app.use("/api/assistant", createAssistantRouter(dependencies.assistantController));
  app.use(express.json({ limit: "32kb" }));
  app.use(cookieParser());
  app.use("/uploads", express.static(join(process.cwd(), "uploads")));

  app.get(
    "/health",
    (_request: Request, response: Response<HealthResponseBody>): void => {
      response.status(200).json({ status: "ok" });
    },
  );
  app.use(
    "/api/auth",
    createAuthRouter(
      dependencies.authController,
      dependencies.passwordResetController,
      dependencies.authenticationMiddleware,
    ),
  );
  app.use("/api/routes", createRouteRouter(dependencies.routeController));
  app.use("/api/place-details", createPlaceRouter(
      dependencies.placeController,
      dependencies.placeReviewController,
      dependencies.placeAnswerController,
      dependencies.nearbyPlaceController,
      dependencies.authenticationMiddleware,
    ));
  app.use(
    "/api/obstacles",
    createCommunityRouter(
      dependencies.communityController,
      dependencies.authenticationMiddleware,
    ),
  );
  app.use(errorHandler);

  return app;
}

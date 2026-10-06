import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { PlaceController } from "../controllers/PlaceController.js";

export function createPlaceRouter(
  placeController: PlaceController,
): Router {
  const placeRouter = Router();
  const placeDetailsRateLimiter = rateLimit({
    windowMs: 60 * 1_000,
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many place requests" },
  });

  placeRouter.get("/:placeId", placeDetailsRateLimiter, placeController.getPlaceDetails);

  return placeRouter;
}

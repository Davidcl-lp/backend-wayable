import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { PlaceController } from "../controllers/PlaceController.js";
import { PlaceReviewController } from "../controllers/PlaceReviewController.js";
import { AuthenticationMiddleware } from "../middleware/AuthenticationMiddleware.js";

export function createPlaceRouter(
  placeController: PlaceController,
  placeReviewController: PlaceReviewController,
  authenticationMiddleware: AuthenticationMiddleware,
): Router {
  const placeRouter = Router();
  const placeDetailsRateLimiter = rateLimit({
    windowMs: 60 * 1_000,
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many place requests" },
  });

  const reviewWriteRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1_000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many review changes" },
  });

  placeRouter.get("/rated", placeDetailsRateLimiter, placeReviewController.listRated);
  placeRouter.get("/:placeId", placeDetailsRateLimiter, placeController.getPlaceDetails);
  placeRouter.get("/:placeId/reviews", placeDetailsRateLimiter, placeReviewController.list);
  placeRouter.put(
    "/:placeId/reviews/me",
    authenticationMiddleware.handle,
    reviewWriteRateLimiter,
    placeReviewController.writeOwn,
  );
  placeRouter.delete(
    "/:placeId/reviews/me",
    authenticationMiddleware.handle,
    reviewWriteRateLimiter,
    placeReviewController.deleteOwn,
  );

  return placeRouter;
}

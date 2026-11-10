import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { PlaceController } from "../controllers/PlaceController.js";
import { NearbyPlaceController } from "../controllers/NearbyPlaceController.js";
import { PlaceAnswerController } from "../controllers/PlaceAnswerController.js";
import { PlaceReviewController } from "../controllers/PlaceReviewController.js";
import { AuthenticationMiddleware } from "../middleware/AuthenticationMiddleware.js";

export function createPlaceRouter(
  placeController: PlaceController,
  placeReviewController: PlaceReviewController,
  placeAnswerController: PlaceAnswerController,
  nearbyPlaceController: NearbyPlaceController,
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
  placeRouter.get("/nearby", placeDetailsRateLimiter, nearbyPlaceController.list);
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

  const answerWriteRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1_000,
    limit: 200,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many answer changes" },
  });

  placeRouter.get("/:placeId/answers", placeDetailsRateLimiter, placeAnswerController.summary);
  placeRouter.get("/:placeId/answers/me", authenticationMiddleware.handle, placeAnswerController.own);
  placeRouter.put(
    "/:placeId/answers/me/:questionId",
    authenticationMiddleware.handle,
    answerWriteRateLimiter,
    placeAnswerController.answer,
  );

  return placeRouter;
}

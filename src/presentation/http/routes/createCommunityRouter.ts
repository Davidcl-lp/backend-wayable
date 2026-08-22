import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { CommunityController } from "../controllers/CommunityController.js";
import { AuthenticationMiddleware } from "../middleware/AuthenticationMiddleware.js";

export function createCommunityRouter(
  controller: CommunityController,
  authenticationMiddleware: AuthenticationMiddleware,
): Router {
  const router = Router();
  const communityWriteRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1_000,
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many community contributions. Please try again later." },
  });
  const obstacleCreationRateLimiter = rateLimit({
    windowMs: 60 * 60 * 1_000,
    limit: 12,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many obstacle reports. Please try again later." },
  });

  router.get("/", controller.listObstacles);
  router.get("/me/profile", authenticationMiddleware.handle, controller.getMyProfile);
  router.post("/location-candidates", authenticationMiddleware.handle, communityWriteRateLimiter, controller.findLocationCandidates);
  router.post("/evidence", authenticationMiddleware.handle, communityWriteRateLimiter,);
  router.post("/", authenticationMiddleware.handle, obstacleCreationRateLimiter, controller.createObstacle);
  router.get("/:id", controller.getObstacle);
  router.patch("/:id", authenticationMiddleware.handle, communityWriteRateLimiter, controller.reviseObstacle);
  router.put("/:id/vote", authenticationMiddleware.handle, communityWriteRateLimiter, controller.voteObstacle);
  router.delete("/:id/vote", authenticationMiddleware.handle, communityWriteRateLimiter, controller.removeVote);
  return router;
}

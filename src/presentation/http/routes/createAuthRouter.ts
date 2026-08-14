import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { AuthController } from "../controllers/AuthController.js";
import { AuthenticationMiddleware } from "../middleware/AuthenticationMiddleware.js";

export function createAuthRouter(
  authController: AuthController,
  authenticationMiddleware: AuthenticationMiddleware,
): Router {
  const authenticationRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1_000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many authentication attempts" },
  });
  const router = Router();

  router.post("/register", authenticationRateLimiter, authController.register);
  router.post("/login", authenticationRateLimiter, authController.login);
  router.post("/refresh", authenticationRateLimiter, authController.refresh);
  router.post("/logout", authController.logout);
  router.post(
    "/logout-all",
    authenticationMiddleware.handle,
    authController.logoutAll,
  );
  router.get(
    "/me",
    authenticationMiddleware.handle,
    authController.getCurrentUser,
  );
  router.put(
    "/me/accessibility-profile",
    authenticationMiddleware.handle,
    authController.updateAccessibilityProfile,
  );

  return router;
}

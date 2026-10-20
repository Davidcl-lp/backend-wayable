import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { AuthController } from "../controllers/AuthController.js";
import { PasswordResetController } from "../controllers/PasswordResetController.js";
import { AuthenticationMiddleware } from "../middleware/AuthenticationMiddleware.js";

export function createAuthRouter(
  authController: AuthController,
  passwordResetController: PasswordResetController,
  authenticationMiddleware: AuthenticationMiddleware,
): Router {
  const router = Router();
  const authenticationRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1_000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many authentication attempts" },
  });

  const passwordResetRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1_000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many password reset requests" },
  });

  router.post("/password-reset", passwordResetRateLimiter, passwordResetController.request);
  router.post("/password-reset/confirm", authenticationRateLimiter, passwordResetController.confirm);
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
    "/me/accessibility-profiles",
    authenticationMiddleware.handle,
    authController.updateAccessibilityNeeds,
  );
  router.delete(
    "/me",
    authenticationRateLimiter,
    authenticationMiddleware.handle,
    authController.deleteAccount,
  );

  return router;
}

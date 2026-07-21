import { Router } from "express";
import { AuthController } from "../controllers/AuthController.js";
import { AuthenticationMiddleware } from "../middleware/AuthenticationMiddleware.js";

export function createAuthRouter(
  authController: AuthController,
  authenticationMiddleware: AuthenticationMiddleware,
): Router {
  const router = Router();

  router.post("/register", authController.register);
  router.post("/login", authController.login);
  router.post("/refresh", authController.refresh);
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

  return router;
}

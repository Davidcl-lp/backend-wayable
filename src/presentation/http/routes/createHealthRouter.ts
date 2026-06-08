import { Request, Response, Router } from "express";

export interface HealthResponseBody {
  readonly status: "ok";
}

export function createHealthRouter(): Router {
  const router = Router();

  router.get("/", (_request: Request, response: Response<HealthResponseBody>): void => {
    response.status(200).json({ status: "ok" });
  });

  return router;
}

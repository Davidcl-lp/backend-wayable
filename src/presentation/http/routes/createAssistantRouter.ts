import express, { Router } from "express";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import { AssistantController } from "../controllers/AssistantController.js";

const acceptedAudioTypes = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav", "audio/aac"];

export function createAssistantRouter(controller: AssistantController): Router {
  const router = Router();
  const audioUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 4 * 1_024 * 1_024, files: 1 },
    fileFilter: (_request, file, callback): void => {
      const baseType = file.mimetype.split(";")[0]?.trim() ?? "";
      callback(null, acceptedAudioTypes.includes(baseType));
    },
  });
  const conversationRateLimiter = rateLimit({
    windowMs: 60 * 1_000,
    limit: 40,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many assistant requests. Please wait a moment." },
  });
  const transcriptionRateLimiter = rateLimit({
    windowMs: 60 * 1_000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many voice recordings. Please wait a moment." },
  });

  const speechRateLimiter = rateLimit({
    windowMs: 60 * 1_000,
    limit: 90,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many speech requests. Please wait a moment." },
  });

  const realtimeRateLimiter = rateLimit({
    windowMs: 60 * 1_000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many live sessions. Please wait a moment." },
  });

  const webSearchRateLimiter = rateLimit({
    windowMs: 60 * 1_000,
    limit: 15,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many searches. Please wait a moment." },
  });

  router.get("/status", controller.getStatus);
  router.post("/web-search", webSearchRateLimiter, express.json({ limit: "4kb" }), controller.searchWeb);
  router.post(
    "/realtime-session",
    realtimeRateLimiter,
    express.json({ limit: "8kb" }),
    controller.createRealtimeSession,
  );
  router.post("/speech", speechRateLimiter, express.json({ limit: "8kb" }), controller.speak);
  router.post(
    "/conversation",
    conversationRateLimiter,
    express.json({ limit: "256kb" }),
    controller.continueConversation,
  );
  router.post(
    "/transcriptions",
    transcriptionRateLimiter,
    audioUpload.single("audio"),
    controller.transcribe,
  );

  return router;
}

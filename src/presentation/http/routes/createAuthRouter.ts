import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";
import { jwtVerify, SignJWT } from "jose";
import { randomBytes } from "node:crypto";
import { CookieOptions, Request, Response, Router } from "express";
import { Environment } from "../../../config/Environment.js";

const prisma = new PrismaClient();

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: false,
  sameSite: "lax",
  path: "/api/auth",
};

async function createAccessToken(environment: Environment, userId: string): Promise<{ token: string; expiresAt: Date }> {
  const expiresAt = new Date(Date.now() + environment.ACCESS_TOKEN_TTL_MINUTES * 60 * 1000);
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(new TextEncoder().encode(environment.ACCESS_TOKEN_SECRET));
  return { token: token, expiresAt: expiresAt };
}

async function createSession(environment: Environment, res: Response, userId: string): Promise<void> {
  const refreshToken = randomBytes(48).toString("base64url");
  const expiresAt = new Date(Date.now() + environment.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  await prisma.authSession.create({ data: { refreshToken: refreshToken, userId: userId, expiresAt: expiresAt } });
  res.cookie("wayable_refresh_token", refreshToken, { ...cookieOptions, expires: expiresAt });
}

export function createAuthRouter(environment: Environment): Router {
  const router = Router();

  router.post("/register", async (req: Request, res: Response): Promise<void> => {
    const email = req.body?.email;
    const displayName = req.body?.displayName;
    const password = req.body?.password;

    if (typeof email !== "string" || !email.includes("@")) {
      res.status(400).json({ error: "Invalid email." });
      return;
    }
    if (typeof displayName !== "string" || displayName.trim().length < 2) {
      res.status(400).json({ error: "Invalid name." });
      return;
    }
    if (typeof password !== "string" || password.length < 8) {
      res.status(400).json({ error: "Password too short." });
      return;
    }

    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) {
      res.status(409).json({ error: "Email already registered." });
      return;
    }

    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        displayName: displayName.trim(),
        passwordHash: await argon2.hash(password),
      },
    });

    const accessToken = await createAccessToken(environment, user.id);
    await createSession(environment, res, user.id);
    res.status(201).json({
      user: { id: user.id, email: user.email, displayName: user.displayName },
      accessToken: accessToken.token,
      accessTokenExpiresAt: accessToken.expiresAt.toISOString(),
    });
  });

  router.post("/login", async (req: Request, res: Response): Promise<void> => {
    const email = req.body?.email;
    const password = req.body?.password;

    if (typeof email !== "string" || typeof password !== "string") {
      res.status(400).json({ error: "Invalid credentials." });
      return;
    }

    const found = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });

    if (!found || !(await argon2.verify(found.passwordHash, password))) {
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }

    const accessToken = await createAccessToken(environment, found.id);
    await createSession(environment, res, found.id);
    res.json({
      user: { id: found.id, email: found.email, displayName: found.displayName },
      accessToken: accessToken.token,
      accessTokenExpiresAt: accessToken.expiresAt.toISOString(),
    });
  });

  router.post("/refresh", async (req: Request, res: Response): Promise<void> => {
    const refreshToken = req.cookies?.wayable_refresh_token;
    if (typeof refreshToken !== "string") {
      res.status(401).json({ error: "Refresh token missing." });
      return;
    }

    const session = await prisma.authSession.findUnique({ where: { refreshToken: refreshToken } });
    if (session) {
      await prisma.authSession.delete({ where: { id: session.id } });
    }
    if (!session || session.expiresAt < new Date()) {
      res.clearCookie("wayable_refresh_token", cookieOptions);
      res.status(401).json({ error: "Invalid refresh token." });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user) {
      res.clearCookie("wayable_refresh_token", cookieOptions);
      res.status(401).json({ error: "Invalid refresh token." });
      return;
    }

    const accessToken = await createAccessToken(environment, user.id);
    await createSession(environment, res, user.id);
    res.json({
      user: { id: user.id, email: user.email, displayName: user.displayName },
      accessToken: accessToken.token,
      accessTokenExpiresAt: accessToken.expiresAt.toISOString(),
    });
  });

  router.post("/logout", async (req: Request, res: Response): Promise<void> => {
    const refreshToken = req.cookies?.wayable_refresh_token;
    if (typeof refreshToken === "string") {
      await prisma.authSession.deleteMany({ where: { refreshToken: refreshToken } });
    }
    res.clearCookie("wayable_refresh_token", cookieOptions);
    res.status(204).send();
  });

  router.get("/me", async (req: Request, res: Response): Promise<void> => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      res.status(401).json({ error: "Not authenticated." });
      return;
    }

    let userId: string | undefined;
    try {
      const result = await jwtVerify(header.slice(7), new TextEncoder().encode(environment.ACCESS_TOKEN_SECRET));
      userId = result.payload.sub;
    } catch {
      res.status(401).json({ error: "Invalid token." });
      return;
    }

    if (!userId) {
      res.status(401).json({ error: "Invalid token." });
      return;
    }
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      res.json({ id: user.id, email: user.email, displayName: user.displayName });
      return;
    }
    res.status(401).json({ error: "Invalid token." });
  });

  return router;
}

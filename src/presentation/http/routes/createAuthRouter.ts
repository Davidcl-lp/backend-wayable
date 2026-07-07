import argon2 from "argon2";
import { jwtVerify, SignJWT } from "jose";
import { randomBytes, randomUUID } from "node:crypto";
import { CookieOptions, Request, Response, Router } from "express";

interface User {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
}

interface Session {
  refreshToken: string;
  userId: string;
  expiresAt: Date;
}

const users: User[] = [];
const sessions: Session[] = [];

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: false,
  sameSite: "lax",
  path: "/api/auth",
};

const secret = new TextEncoder().encode("wayable-secret-key-for-tokens-1234567890");

async function createAccessToken(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(secret);
  return { token: token, expiresAt: expiresAt };
}

function createSession(res: Response, userId: string): void {
  const refreshToken = randomBytes(48).toString("base64url");
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  sessions.push({ refreshToken: refreshToken, userId: userId, expiresAt: expiresAt });
  res.cookie("wayable_refresh_token", refreshToken, { ...cookieOptions, expires: expiresAt });
}

export function createAuthRouter(): Router {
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

    for (const user of users) {
      if (user.email === email.toLowerCase()) {
        res.status(409).json({ error: "Email already registered." });
        return;
      }
    }

    const user: User = {
      id: randomUUID(),
      email: email.toLowerCase(),
      displayName: displayName.trim(),
      passwordHash: await argon2.hash(password),
    };
    users.push(user);

    const accessToken = await createAccessToken(user.id);
    createSession(res, user.id);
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

    let found: User | undefined;
    for (const user of users) {
      if (user.email === email.toLowerCase()) {
        found = user;
      }
    }

    if (!found || !(await argon2.verify(found.passwordHash, password))) {
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }

    const accessToken = await createAccessToken(found.id);
    createSession(res, found.id);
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

    let session: Session | undefined;
    for (let i = 0; i < sessions.length; i++) {
      if (sessions[i]!.refreshToken === refreshToken) {
        session = sessions[i];
        sessions.splice(i, 1);
        break;
      }
    }
    if (!session || session.expiresAt < new Date()) {
      res.clearCookie("wayable_refresh_token", cookieOptions);
      res.status(401).json({ error: "Invalid refresh token." });
      return;
    }

    let user: User | undefined;
    for (const u of users) {
      if (u.id === session.userId) {
        user = u;
      }
    }
    if (!user) {
      res.clearCookie("wayable_refresh_token", cookieOptions);
      res.status(401).json({ error: "Invalid refresh token." });
      return;
    }

    const accessToken = await createAccessToken(user.id);
    createSession(res, user.id);
    res.json({
      user: { id: user.id, email: user.email, displayName: user.displayName },
      accessToken: accessToken.token,
      accessTokenExpiresAt: accessToken.expiresAt.toISOString(),
    });
  });

  router.post("/logout", (req: Request, res: Response): void => {
    const refreshToken = req.cookies?.wayable_refresh_token;
    for (let i = 0; i < sessions.length; i++) {
      if (sessions[i]!.refreshToken === refreshToken) {
        sessions.splice(i, 1);
        break;
      }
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
      const result = await jwtVerify(header.slice(7), secret);
      userId = result.payload.sub;
    } catch {
      res.status(401).json({ error: "Invalid token." });
      return;
    }

    for (const user of users) {
      if (user.id === userId) {
        res.json({ id: user.id, email: user.email, displayName: user.displayName });
        return;
      }
    }
    res.status(401).json({ error: "Invalid token." });
  });

  return router;
}

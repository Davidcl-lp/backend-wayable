import argon2 from "argon2";
import { randomUUID } from "node:crypto";
import { Request, Response, Router } from "express";

interface User {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
}

const users: User[] = [];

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

    res.status(201).json({ id: user.id, email: user.email, displayName: user.displayName });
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

    res.json({ id: found.id, email: found.email, displayName: found.displayName });
  });

  return router;
}

import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { AddressInfo } from "node:net";
import { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createApplicationDependencies } from "../src/composition/createApplicationDependencies.js";
import { Environment, EnvironmentLoader } from "../src/config/Environment.js";

const testEnvironment: Environment = new EnvironmentLoader().load({ ...process.env, NODE_ENV: "test" });

describe("auth", (): void => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async (): Promise<void> => {
    const prisma = new PrismaClient();
    await prisma.user.deleteMany({ where: { email: { endsWith: "@example.com" } } });
    await prisma.$disconnect();
    server = createApp(testEnvironment, createApplicationDependencies(testEnvironment)).listen(0);
    await new Promise<void>((resolve: () => void): void => {
      server.once("listening", resolve);
    });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async (): Promise<void> => {
    await new Promise<void>((resolve: () => void): void => {
      server.close((): void => resolve());
    });
  });

  async function putProfile(accessToken: string, body: object): Promise<Response> {
    return fetch(`${baseUrl}/api/auth/me/accessibility-profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(body),
    });
  }

  async function post(path: string, body: object): Promise<Response> {
    return fetch(`${baseUrl}/api/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  it("registers a user and does not return the password", async (): Promise<void> => {
    const response = await post("register", { email: "Ana@Example.com", displayName: "Ana", password: "password-1234" });
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.user.email).toBe("ana@example.com");
    expect(body.user.passwordHash).toBeUndefined();
    expect(typeof body.accessToken).toBe("string");
  });

  it("rejects an email that is already registered", async (): Promise<void> => {
    const response = await post("register", { email: "ana@example.com", displayName: "Ana", password: "password-1234" });

    expect(response.status).toBe(409);
  });

  it("rejects a short password", async (): Promise<void> => {
    const response = await post("register", { email: "luis@example.com", displayName: "Luis", password: "123" });

    expect(response.status).toBe(400);
  });

  it("logs in with the right password", async (): Promise<void> => {
    const response = await post("login", { email: "ana@example.com", password: "password-1234" });

    expect(response.status).toBe(200);
    expect((await response.json()).user.displayName).toBe("Ana");
  });

  it("returns the current user with the access token", async (): Promise<void> => {
    const login = await (await post("login", { email: "ana@example.com", password: "password-1234" })).json();
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${login.accessToken}` },
    });

    expect(response.status).toBe(200);
    expect((await response.json()).email).toBe("ana@example.com");
  });

  it("saves and removes the accessibility profile", async (): Promise<void> => {
    const login = await (await post("login", { email: "ana@example.com", password: "password-1234" })).json();
    expect(login.user.accessibilityProfile).toBeNull();

    const saved = await putProfile(login.accessToken, { accessibilityProfile: "wheelchair" });
    expect(saved.status).toBe(200);
    expect((await saved.json()).accessibilityProfile).toBe("wheelchair");

    const me = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${login.accessToken}` },
    });
    expect((await me.json()).accessibilityProfile).toBe("wheelchair");

    const removed = await putProfile(login.accessToken, { accessibilityProfile: null });
    expect((await removed.json()).accessibilityProfile).toBeNull();
  });

  it("rejects an unknown accessibility profile and a missing token", async (): Promise<void> => {
    const login = await (await post("login", { email: "ana@example.com", password: "password-1234" })).json();

    expect((await putProfile(login.accessToken, { accessibilityProfile: "flying" })).status).toBe(400);
    expect((await putProfile("", { accessibilityProfile: "wheelchair" })).status).toBe(401);
  });

  it("registers with an accessibility profile", async (): Promise<void> => {
    const response = await post("register", {
      email: "eva@example.com",
      displayName: "Eva",
      password: "password-1234",
      accessibilityProfile: "hearing_impairment",
    });

    expect(response.status).toBe(201);
    expect((await response.json()).user.accessibilityProfile).toBe("hearing_impairment");
  });

  it("gives a new access token with the refresh cookie", async (): Promise<void> => {
    const login = await post("login", { email: "ana@example.com", password: "password-1234" });
    const cookie = login.headers.get("set-cookie")!.split(";")[0]!;
    const response = await fetch(`${baseUrl}/api/auth/refresh`, { method: "POST", headers: { Cookie: cookie } });

    expect(login.headers.get("set-cookie")).toContain("HttpOnly");
    expect(response.status).toBe(200);
    expect(typeof (await response.json()).accessToken).toBe("string");
  });

  it("does not accept the same refresh cookie twice", async (): Promise<void> => {
    const login = await post("login", { email: "ana@example.com", password: "password-1234" });
    const cookie = login.headers.get("set-cookie")!.split(";")[0]!;
    await fetch(`${baseUrl}/api/auth/refresh`, { method: "POST", headers: { Cookie: cookie } });
    const response = await fetch(`${baseUrl}/api/auth/refresh`, { method: "POST", headers: { Cookie: cookie } });

    expect(response.status).toBe(401);
  });

  it("closes the whole session when a used refresh cookie comes back", async (): Promise<void> => {
    const login = await post("login", { email: "ana@example.com", password: "password-1234" });
    const firstCookie = login.headers.get("set-cookie")!.split(";")[0]!;
    const refreshed = await fetch(`${baseUrl}/api/auth/refresh`, { method: "POST", headers: { Cookie: firstCookie } });
    const secondCookie = refreshed.headers.get("set-cookie")!.split(";")[0]!;
    await fetch(`${baseUrl}/api/auth/refresh`, { method: "POST", headers: { Cookie: firstCookie } });
    const response = await fetch(`${baseUrl}/api/auth/refresh`, { method: "POST", headers: { Cookie: secondCookie } });

    expect(response.status).toBe(401);
  });

  it("logs out of every device", async (): Promise<void> => {
    const phone = await post("login", { email: "ana@example.com", password: "password-1234" });
    const laptop = await post("login", { email: "ana@example.com", password: "password-1234" });
    const phoneCookie = phone.headers.get("set-cookie")!.split(";")[0]!;
    const { accessToken } = await laptop.json();
    const logout = await fetch(`${baseUrl}/api/auth/logout-all`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const response = await fetch(`${baseUrl}/api/auth/refresh`, { method: "POST", headers: { Cookie: phoneCookie } });

    expect(logout.status).toBe(204);
    expect(response.status).toBe(401);
  });

  it("logs out and the refresh cookie stops working", async (): Promise<void> => {
    const login = await post("login", { email: "ana@example.com", password: "password-1234" });
    const cookie = login.headers.get("set-cookie")!.split(";")[0]!;
    const logout = await fetch(`${baseUrl}/api/auth/logout`, { method: "POST", headers: { Cookie: cookie } });
    const response = await fetch(`${baseUrl}/api/auth/refresh`, { method: "POST", headers: { Cookie: cookie } });

    expect(logout.status).toBe(204);
    expect(response.status).toBe(401);
  });

  it("rejects refresh without a cookie", async (): Promise<void> => {
    const response = await fetch(`${baseUrl}/api/auth/refresh`, { method: "POST" });

    expect(response.status).toBe(401);
  });

  it("rejects /me without a token", async (): Promise<void> => {
    const response = await fetch(`${baseUrl}/api/auth/me`);

    expect(response.status).toBe(401);
  });

  it("rejects /me with a fake token", async (): Promise<void> => {
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: "Bearer not-a-real-token" },
    });

    expect(response.status).toBe(401);
  });

  it("rejects a wrong password", async (): Promise<void> => {
    const response = await post("login", { email: "ana@example.com", password: "wrong" });

    expect(response.status).toBe(401);
  });
});

describe("route validation", (): void => {
  it("rejects missing coordinates", async (): Promise<void> => {
    const server: Server = createApp(testEnvironment, createApplicationDependencies(testEnvironment)).listen(0);
    await new Promise<void>((resolve: () => void): void => {
      server.once("listening", resolve);
    });
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/routes?originLatitude=28.1`);
    server.close();

    expect(response.status).toBe(400);
  });

  it("rejects an unknown accessibility profile", async (): Promise<void> => {
    const server: Server = createApp(testEnvironment, createApplicationDependencies(testEnvironment)).listen(0);
    await new Promise<void>((resolve: () => void): void => {
      server.once("listening", resolve);
    });
    const response = await fetch(
      `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/routes?originLatitude=28.1&originLongitude=-15.4&destinationLatitude=28.11&destinationLongitude=-15.41&accessibilityProfile=flying`,
    );
    server.close();

    expect(response.status).toBe(400);
  });
});

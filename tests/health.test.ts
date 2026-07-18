import "dotenv/config";
import { AddressInfo } from "node:net";
import { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createApplicationDependencies } from "../src/composition/createApplicationDependencies.js";
import { Environment, EnvironmentLoader } from "../src/config/Environment.js";

describe("GET /health", (): void => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async (): Promise<void> => {
    const environment: Environment = new EnvironmentLoader().load({ ...process.env, NODE_ENV: "test" });
    server = createApp(environment, createApplicationDependencies(environment)).listen(0);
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

  it("answers ok", async (): Promise<void> => {
    const response: Response = await fetch(`${baseUrl}/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("does not reveal the framework", async (): Promise<void> => {
    const response: Response = await fetch(`${baseUrl}/health`);

    expect(response.headers.get("x-powered-by")).toBeNull();
  });

  it("allows only the configured frontend origin", async (): Promise<void> => {
    const response: Response = await fetch(`${baseUrl}/health`, {
      headers: { Origin: "http://localhost:3000" },
    });

    expect(response.headers.get("access-control-allow-origin")).toBe("http://localhost:3000");
  });
});

describe("EnvironmentLoader", (): void => {
  it("applies development defaults", (): void => {
    const environment: Environment = new EnvironmentLoader().load({});

    expect(environment.NODE_ENV).toBe("development");
    expect(environment.PORT).toBe(8000);
    expect(environment.TRUST_PROXY_HOPS).toBe(0);
  });

  it("requires a real access token secret in production", (): void => {
    expect((): Environment => new EnvironmentLoader().load({ NODE_ENV: "production" })).toThrow();
  });

  it("rejects an invalid frontend origin", (): void => {
    expect((): Environment => new EnvironmentLoader().load({ FRONTEND_ORIGIN: "not-a-url" }))
      .toThrow();
  });
});

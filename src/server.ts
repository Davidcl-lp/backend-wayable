import "dotenv/config";
import { Express } from "express";
import { createApp } from "./app.js";
import { expiredSessionCleanupIntervalMs } from "./application/privacy/PrivacyPolicy.js";
import { createApplicationDependencies } from "./composition/createApplicationDependencies.js";
import { Environment, EnvironmentLoader } from "./config/Environment.js";

const environment: Environment = new EnvironmentLoader().load(process.env);
const dependencies = createApplicationDependencies(environment);
const app: Express = createApp(environment, dependencies);

app.listen(environment.PORT, (): void => {
  console.log(`Wayable API listening on port ${environment.PORT}.`);
});

interface CleanupTask {
  readonly description: string;
  execute(): Promise<number>;
}

dependencies.backfillReviewedPlacesService.execute().then(
  (recorded: number): void => {
    if (recorded > 0) console.log(`Recorded ${recorded} reviewed places for the map.`);
  },
  (error: unknown): void => {
    console.error("Reviewed place backfill failed", error);
  },
);

scheduleDailyCleanup([
  {
    description: "expired sessions",
    execute: (): Promise<number> => dependencies.purgeExpiredSessionsService.execute(),
  },
  {
    description: "expired password reset links",
    execute: (): Promise<number> => dependencies.purgeExpiredPasswordResetsService.execute(),
  },
]);

function scheduleDailyCleanup(tasks: readonly CleanupTask[]): void {
  const runCleanup = (): void => {
    for (const task of tasks) {
      task.execute().then(
        (deletedCount: number): void => {
          if (deletedCount > 0) {
            console.log(`Deleted ${deletedCount} ${task.description}.`);
          }
        },
        (error: unknown): void => {
          console.error(`Cleanup of ${task.description} failed`, error);
        },
      );
    }
  };

  runCleanup();
  setInterval(runCleanup, expiredSessionCleanupIntervalMs).unref();
}

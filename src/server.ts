import "dotenv/config";
import { Express } from "express";
import { createApp } from "./app.js";
import { createApplicationDependencies } from "./composition/createApplicationDependencies.js";
import { Environment, EnvironmentLoader } from "./config/Environment.js";

const environment: Environment = new EnvironmentLoader().load(process.env);
const dependencies = createApplicationDependencies(environment);
const app: Express = createApp(environment, dependencies);

app.listen(environment.PORT, (): void => {
  console.log(`Wayable API listening on port ${environment.PORT}.`);
});

dependencies.backfillReviewedPlacesService.execute().then(
  (recorded: number): void => {
    if (recorded > 0) console.log(`Recorded ${recorded} reviewed places for the map.`);
  },
  (error: unknown): void => {
    console.error("Reviewed place backfill failed", error);
  },
);

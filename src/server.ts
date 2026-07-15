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

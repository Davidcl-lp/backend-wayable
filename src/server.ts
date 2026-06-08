import "dotenv/config";
import { Express } from "express";
import { createApp } from "./app.js";
import { Environment, EnvironmentLoader } from "./config/Environment.js";

const environment: Environment = new EnvironmentLoader().load(process.env);
const app: Express = createApp(environment);

app.listen(environment.PORT, (): void => {
  console.log(`Wayable API listening on port ${environment.PORT}.`);
});

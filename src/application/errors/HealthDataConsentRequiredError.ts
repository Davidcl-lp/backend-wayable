export class HealthDataConsentRequiredError extends Error {
  public constructor() {
    super("Explicit consent is required to store accessibility needs");
    this.name = "HealthDataConsentRequiredError";
  }
}

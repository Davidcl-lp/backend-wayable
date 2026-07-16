export class EmailAlreadyRegisteredError extends Error {
  public constructor() {
    super("An account already exists for this email address");
    this.name = "EmailAlreadyRegisteredError";
  }
}

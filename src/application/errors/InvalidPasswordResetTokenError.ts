export class InvalidPasswordResetTokenError extends Error {
  public constructor() {
    super("The password reset link is invalid or has expired");
    this.name = "InvalidPasswordResetTokenError";
  }
}

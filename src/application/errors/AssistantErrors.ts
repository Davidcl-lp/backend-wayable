export class AssistantUnavailableError extends Error {
  public constructor(options?: ErrorOptions) {
    super("The voice assistant is temporarily unavailable", options);
    this.name = "AssistantUnavailableError";
  }
}

export class InvalidAssistantRequestError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidAssistantRequestError";
  }
}

export class AssistantQuotaExceededError extends Error {
  public constructor() {
    super("The voice assistant reached its daily limit");
    this.name = "AssistantQuotaExceededError";
  }
}

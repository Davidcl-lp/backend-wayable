export class PlaceNotFoundError extends Error {
  public constructor() {
    super("Place not found");
    this.name = "PlaceNotFoundError";
  }
}

export class PlaceDetailsUnavailableError extends Error {
  public constructor(options?: ErrorOptions) {
    super("Place details are temporarily unavailable", options);
    this.name = "PlaceDetailsUnavailableError";
  }
}

export class InvalidPlaceReviewError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidPlaceReviewError";
  }
}

export class InvalidPlaceAnswerError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidPlaceAnswerError";
  }
}

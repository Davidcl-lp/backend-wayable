export class CommunityResourceNotFoundError extends Error {
  public constructor(message = "The requested community resource was not found.") {
    super(message);
    this.name = "CommunityResourceNotFoundError";
  }
}

export class CommunityActionForbiddenError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "CommunityActionForbiddenError";
  }
}

export class InvalidCommunityRequestError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidCommunityRequestError";
  }
}

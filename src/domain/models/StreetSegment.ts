export class StreetSegment {
  public constructor(
    public readonly destinationNodeId: string,
    public readonly distanceMeters: number,
    public readonly sourceReference: string,
  ) {
    if (distanceMeters < 0) {
      throw new RangeError("Street segment distance cannot be negative.");
    }
  }
}

import { GeoCoordinate } from "./GeoCoordinate.js";
import { StreetSegment } from "./StreetSegment.js";
import {
  defaultStreetNodeAccessibility,
  StreetNodeAccessibility,
} from "./StreetAccessibility.js";

export class StreetNode {
  private readonly mutableOutgoingSegments: StreetSegment[] = [];

  public constructor(
    public readonly id: string,
    public readonly coordinate: GeoCoordinate,
    public readonly accessibility: StreetNodeAccessibility =
      defaultStreetNodeAccessibility,
  ) {}

  public get outgoingSegments(): readonly StreetSegment[] {
    return this.mutableOutgoingSegments;
  }

  public addOutgoingSegment(segment: StreetSegment): void {
    this.mutableOutgoingSegments.push(segment);
  }
}

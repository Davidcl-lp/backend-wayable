import { describe, expect, it } from "vitest";
import { GeoCoordinate } from "../../src/domain/models/GeoCoordinate.js";

describe("GeoCoordinate", (): void => {
  it("calculates the distance between two coordinates in meters", (): void => {
    const firstCoordinate = new GeoCoordinate(28.1, -15.4);
    const secondCoordinate = new GeoCoordinate(28.101, -15.4);

    expect(firstCoordinate.distanceTo(secondCoordinate)).toBeCloseTo(111.19, 0);
  });

  it("rejects coordinates outside the valid latitude range", (): void => {
    expect((): GeoCoordinate => new GeoCoordinate(91, 0)).toThrow(RangeError);
  });
});

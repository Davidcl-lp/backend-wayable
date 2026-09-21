export type CoordinateTuple = readonly [latitude: number, longitude: number];

export class GeoCoordinate {
  public constructor(
    public readonly latitude: number,
    public readonly longitude: number,
  ) {
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      throw new RangeError("Latitude must be between -90 and 90 degrees.");
    }

    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new RangeError("Longitude must be between -180 and 180 degrees.");
    }
  }

  public toTuple(): CoordinateTuple {
    return [this.latitude, this.longitude];
  }

  public distanceTo(otherCoordinate: GeoCoordinate): number {
    const earthRadiusMeters = 6_371_000;
    const latitudeDelta = GeoCoordinate.toRadians(
      otherCoordinate.latitude - this.latitude,
    );
    const longitudeDelta = GeoCoordinate.toRadians(
      otherCoordinate.longitude - this.longitude,
    );
    const originLatitude = GeoCoordinate.toRadians(this.latitude);
    const destinationLatitude = GeoCoordinate.toRadians(
      otherCoordinate.latitude,
    );

    const haversineValue =
      Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(originLatitude) *
        Math.cos(destinationLatitude) *
        Math.sin(longitudeDelta / 2) ** 2;
    const angularDistance =
      2 * Math.atan2(Math.sqrt(haversineValue), Math.sqrt(1 - haversineValue));

    return earthRadiusMeters * angularDistance;
  }

  public bearingTo(otherCoordinate: GeoCoordinate): number {
    const originLatitude = GeoCoordinate.toRadians(this.latitude);
    const destinationLatitude = GeoCoordinate.toRadians(otherCoordinate.latitude);
    const longitudeDelta = GeoCoordinate.toRadians(otherCoordinate.longitude - this.longitude);
    const y = Math.sin(longitudeDelta) * Math.cos(destinationLatitude);
    const x =
      Math.cos(originLatitude) * Math.sin(destinationLatitude) -
      Math.sin(originLatitude) * Math.cos(destinationLatitude) * Math.cos(longitudeDelta);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  }

  private static toRadians(degrees: number): number {
    return (degrees * Math.PI) / 180;
  }
}

import {
  BarrierPassability,
  CrossingAccessibility,
  KerbType,
  PathType,
  PedestrianAccess,
  SidewalkPresence,
  SmoothnessType,
  StreetNodeAccessibility,
  StreetSegmentAccessibility,
  SurfaceType,
  WheelchairAccess,
} from "../../domain/models/StreetAccessibility.js";

export type OpenStreetMapTags = Readonly<Record<string, string>>;
export type TravelDirection = "forward" | "reverse";

export class OpenStreetMapAccessibilityAdapter {
  public adaptWay(
    tags: OpenStreetMapTags,
    direction: TravelDirection,
  ): StreetSegmentAccessibility {
    const inclinePercent = this.parseIncline(tags.incline, direction);
    const widthMeters = this.parseMeters(this.findPedestrianWidth(tags));
    const stepCount = this.parsePositiveInteger(tags.step_count);
    const name = this.nonEmpty(tags.name ?? tags.ref);

    return {
      pathType: this.mapPathType(tags),
      pedestrianAccess: this.mapPedestrianAccess(tags),
      wheelchairAccess: this.mapWheelchairAccess(tags.wheelchair),
      surface: this.mapSurface(tags.surface),
      smoothness: this.mapSmoothness(tags.smoothness),
      sidewalkPresence: this.mapSidewalk(tags.sidewalk),
      ...(inclinePercent === undefined ? {} : { inclinePercent }),
      ...(widthMeters === undefined ? {} : { widthMeters }),
      ...(stepCount === undefined ? {} : { stepCount }),
      ...this.optionalBoolean("hasWheelchairRamp", tags.ramp),
      ...this.optionalBoolean("hasHandrail", tags.handrail),
      ...this.optionalBoolean(
        "hasStepContrast",
        tags.conveying === "yes" ? undefined : tags["step:contrast"],
      ),
      ...this.optionalBoolean("isLit", tags.lit),
      ...this.optionalBoolean("isSegregated", tags.segregated),
      isTunnel: tags.tunnel === "yes" || tags.covered === "yes",
      isIndoor: tags.indoor === "yes",
      ...(name === undefined ? {} : { name }),
    };
  }

  public adaptNode(tags: OpenStreetMapTags): StreetNodeAccessibility {
    const crossing = this.adaptCrossing(tags);
    return {
      ...(crossing === undefined ? {} : { crossing }),
      barrierPassability: this.mapBarrierPassability(tags),
      isElevator: tags.highway === "elevator" || tags.elevator === "yes",
    };
  }

  public getFootDirection(tags: OpenStreetMapTags): "both" | TravelDirection {
    const footOneWay = tags["oneway:foot"];
    if (footOneWay === "-1") {
      return "reverse";
    }
    return footOneWay === "yes" || footOneWay === "1" || footOneWay === "true"
      ? "forward"
      : "both";
  }

  private adaptCrossing(
    tags: OpenStreetMapTags,
  ): CrossingAccessibility | undefined {
    if (
      tags.highway !== "crossing" &&
      tags.footway !== "crossing" &&
      tags.barrier !== "kerb" &&
      tags.kerb === undefined
    ) {
      return undefined;
    }

    const kerbHeightMeters = this.parseMeters(
      tags["kerb:height"] ?? tags["crossing:kerb_extension"],
    );
    return {
      ...this.optionalBoolean(
        "hasSignals",
        tags.crossing === "traffic_signals" ||
          tags.crossing_ref === "pelican" ||
          tags["crossing:signals"] === "yes"
          ? "yes"
          : tags["crossing:signals"],
      ),
      ...this.optionalMarkings(tags),
      ...this.optionalBoolean("hasIsland", tags.crossing_island),
      ...this.optionalBoolean("hasTactilePaving", tags.tactile_paving),
      ...this.optionalBoolean("hasSoundSignal", tags.traffic_signals_sound),
      ...this.optionalBoolean(
        "hasVibrationSignal",
        tags.traffic_signals_vibration,
      ),
      ...this.optionalBoolean(
        "hasTactileArrow",
        tags.traffic_signals_arrow,
      ),
      kerbType: this.mapKerbType(tags.kerb),
      ...(kerbHeightMeters === undefined ? {} : { kerbHeightMeters }),
    };
  }

  private mapPathType(tags: OpenStreetMapTags): PathType {
    if (tags.highway === "steps") return "steps";
    if (tags.footway === "crossing") return "crossing";
    if (tags.footway === "sidewalk" || tags.sidewalk === "separate") {
      return "sidewalk";
    }
    const mapping: Readonly<Record<string, PathType>> = {
      footway: "footway",
      pedestrian: "pedestrian",
      living_street: "living_street",
      residential: "residential",
      service: "service",
      cycleway: "cycleway",
      path: "footway",
      primary: "road",
      secondary: "road",
      tertiary: "road",
      unclassified: "road",
    };
    return mapping[tags.highway ?? ""] ?? "other";
  }

  private mapPedestrianAccess(tags: OpenStreetMapTags): PedestrianAccess {
    const value = tags.foot ?? tags.access;
    if (["no", "agricultural", "forestry"].includes(value ?? "")) {
      return "prohibited";
    }
    if (value === "private") return "private";
    if (["permissive", "destination", "customers"].includes(value ?? "")) {
      return "permissive";
    }
    if (["yes", "designated", "official"].includes(value ?? "")) {
      return "allowed";
    }
    return "unknown";
  }

  private mapWheelchairAccess(value: string | undefined): WheelchairAccess {
    if (value === "yes" || value === "designated") return "allowed";
    if (value === "limited") return "limited";
    if (value === "no") return "prohibited";
    return "unknown";
  }

  private mapSurface(value: string | undefined): SurfaceType {
    const mapping: Readonly<Record<string, SurfaceType>> = {
      asphalt: "asphalt",
      concrete: "concrete",
      concrete_lanes: "concrete",
      concrete_plates: "concrete",
      paving_stones: "paving_stones",
      sett: "cobblestone",
      unhewn_cobblestone: "cobblestone",
      cobblestone: "cobblestone",
      compacted: "compacted",
      fine_gravel: "fine_gravel",
      gravel: "gravel",
      pebblestone: "gravel",
      ground: "ground",
      dirt: "ground",
      earth: "ground",
      grass: "grass",
      sand: "sand",
      mud: "mud",
      metal: "metal",
      wood: "wood",
    };
    return mapping[value ?? ""] ?? "unknown";
  }

  private mapSmoothness(value: string | undefined): SmoothnessType {
    const allowed: readonly SmoothnessType[] = [
      "excellent",
      "good",
      "intermediate",
      "bad",
      "very_bad",
      "impassable",
    ];
    return allowed.includes(value as SmoothnessType)
      ? (value as SmoothnessType)
      : "unknown";
  }

  private mapSidewalk(value: string | undefined): SidewalkPresence {
    const mapping: Readonly<Record<string, SidewalkPresence>> = {
      both: "both",
      left: "left",
      right: "right",
      separate: "separate",
      no: "none",
      none: "none",
    };
    return mapping[value ?? ""] ?? "unknown";
  }

  private mapKerbType(value: string | undefined): KerbType {
    if (value === "flush") return "flush";
    if (value === "lowered" || value === "rolled") return "lowered";
    if (value === "raised") return "raised";
    if (value === "no") return "none";
    return "unknown";
  }

  private mapBarrierPassability(tags: OpenStreetMapTags): BarrierPassability {
    if (tags.barrier === undefined) return "none";
    if (tags.barrier === "kerb") {
      return ["flush", "lowered", "no"].includes(tags.kerb ?? "")
        ? "passable"
        : "restricted";
    }
    if (tags.foot === "no" || tags.access === "no") return "prohibited";
    if (tags.foot === "yes" || tags.access === "yes") return "passable";
    if (["bollard", "cycle_barrier", "kissing_gate", "stile"].includes(tags.barrier)) {
      return "restricted";
    }
    return "restricted";
  }

  private parseIncline(
    value: string | undefined,
    direction: TravelDirection,
  ): number | undefined {
    if (value === "up") return direction === "forward" ? 10 : -10;
    if (value === "down") return direction === "forward" ? -10 : 10;
    const parsed = this.parseNumber(value?.replace("%", ""));
    return parsed === undefined || direction === "forward" ? parsed : -parsed;
  }

  private findPedestrianWidth(tags: OpenStreetMapTags): string | undefined {
    const sidewalkWidth =
      tags["sidewalk:width"] ??
      tags["sidewalk:both:width"] ??
      tags["sidewalk:left:width"] ??
      tags["sidewalk:right:width"];
    if (sidewalkWidth !== undefined) return sidewalkWidth;
    return ["footway", "path", "steps", "pedestrian", "cycleway"].includes(
      tags.highway ?? "",
    )
      ? tags.width ?? tags.est_width
      : undefined;
  }

  private optionalMarkings(
    tags: OpenStreetMapTags,
  ): Partial<Record<"hasMarkings", boolean>> {
    const value = tags["crossing:markings"];
    if (tags.crossing === "unmarked" || value === "no") {
      return { hasMarkings: false };
    }
    return value === undefined || value === "unknown"
      ? {}
      : { hasMarkings: true };
  }

  private parseMeters(value: string | undefined): number | undefined {
    if (value === undefined) return undefined;
    const normalized = value.trim().toLowerCase();
    if (normalized.endsWith("cm")) {
      const centimeters = this.parseNumber(normalized.replace("cm", ""));
      return centimeters === undefined ? undefined : centimeters / 100;
    }
    if (normalized.endsWith("ft") || normalized.includes("'")) {
      const feet = this.parseNumber(normalized.replace("ft", "").replace("'", ""));
      return feet === undefined ? undefined : feet * 0.3048;
    }
    return this.parseNumber(normalized.replace("m", ""));
  }

  private parsePositiveInteger(value: string | undefined): number | undefined {
    const parsed = this.parseNumber(value);
    return parsed === undefined ? undefined : Math.max(0, Math.round(parsed));
  }

  private parseNumber(value: string | undefined): number | undefined {
    if (value === undefined) return undefined;
    const parsed = Number.parseFloat(value.replace(",", "."));
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  private optionalBoolean<Key extends string>(
    key: Key,
    value: string | undefined,
  ): Partial<Record<Key, boolean>> {
    if (["yes", "designated", "automatic"].includes(value ?? "")) {
      return { [key]: true } as Partial<Record<Key, boolean>>;
    }
    if (["no", "none"].includes(value ?? "")) {
      return { [key]: false } as Partial<Record<Key, boolean>>;
    }
    return {};
  }

  private nonEmpty(value: string | undefined): string | undefined {
    const normalized = value?.trim();
    return normalized === "" ? undefined : normalized;
  }
}

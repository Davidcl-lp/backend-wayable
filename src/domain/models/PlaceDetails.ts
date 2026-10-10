import { GeoCoordinate } from "./GeoCoordinate.js";

export type AccessibilityAnswer = "yes" | "limited" | "no" | "unknown";

export interface PlaceAccessibility {
  readonly entrance: AccessibilityAnswer;
  readonly toilets: AccessibilityAnswer;
  readonly description?: string;
}

export type LocalTime = string;

export interface OpeningInterval {
  readonly opens: LocalTime;
  readonly closes: LocalTime;
}

export interface DailyOpeningHours {
  readonly date: string;
  readonly intervals: readonly OpeningInterval[];
}

export type OpeningStatus = "open" | "closed" | "unknown";

export interface OpeningSchedule {
  readonly raw: string;
  readonly isInterpreted: boolean;
  readonly status: OpeningStatus;
  readonly nextChange: { readonly daysFromToday: number; readonly at: LocalTime } | null;
  readonly days: readonly DailyOpeningHours[];
}

export interface PlacePhoto {
  readonly imageUrl: string;
  readonly sourcePageUrl: string;
  readonly author?: string;
  readonly license?: string;
}

export interface PlaceDetails {
  readonly id: string;
  readonly name: string;
  readonly category?: string;
  readonly address?: string;
  readonly coordinate: GeoCoordinate;
  readonly openingHours: OpeningSchedule | null;
  readonly phone?: string;
  readonly website?: string;
  readonly accessibility: PlaceAccessibility;
  readonly photo: PlacePhoto | null;
}

import OpeningHours from "opening_hours";
import {
  DailyOpeningHours,
  LocalTime,
  OpeningInterval,
  OpeningSchedule,
} from "../../domain/models/PlaceDetails.js";

export interface PlaceRegion {
  readonly latitude: number;
  readonly longitude: number;
  readonly countryCode: string;
  readonly state: string;
  readonly timeZone: string;
}

const daysShown = 7;
const millisecondsPerDay = 24 * 60 * 60 * 1_000;

export class OpeningHoursEvaluator {
  public constructor(
    private readonly region: PlaceRegion,
    private readonly now: () => Date = (): Date => new Date(),
  ) {}

  public evaluate(rawValue: string): OpeningSchedule {
    const raw = rawValue.trim();
    let schedule: OpeningHours;
    try {
      schedule = new OpeningHours(raw, {
        lat: this.region.latitude,
        lon: this.region.longitude,
        address: { country_code: this.region.countryCode, state: this.region.state },
      });
    } catch {
      return { raw, isInterpreted: false, status: "unknown", nextChange: null, days: [] };
    }

    const wallClockNow = this.toWallClock(this.now());
    const startOfToday = new Date(
      wallClockNow.getFullYear(),
      wallClockNow.getMonth(),
      wallClockNow.getDate(),
    );
    const endOfWindow = this.addDays(startOfToday, daysShown);

    const status = schedule.getUnknown(wallClockNow)
      ? "unknown"
      : schedule.getState(wallClockNow)
        ? "open"
        : "closed";
    const nextChangeDate = schedule.getNextChange(wallClockNow, endOfWindow);

    return {
      raw,
      isInterpreted: true,
      status,
      nextChange: nextChangeDate === undefined
        ? null
        : {
          daysFromToday: this.wholeDaysBetween(startOfToday, nextChangeDate),
          at: this.formatTime(nextChangeDate),
        },
      days: this.buildDays(schedule, startOfToday),
    };
  }

  private buildDays(schedule: OpeningHours, startOfToday: Date): DailyOpeningHours[] {
    return Array.from({ length: daysShown }, (_unused: unknown, offset: number): DailyOpeningHours => {
      const dayStart = this.addDays(startOfToday, offset);
      const dayEnd = this.addDays(startOfToday, offset + 1);
      const intervals = schedule
        .getOpenIntervals(dayStart, dayEnd)
        .map(([opens, closes]: [Date, Date, boolean, string | undefined]): OpeningInterval => ({
          opens: this.formatTime(opens),
          closes: closes.getTime() >= dayEnd.getTime() ? "24:00" : this.formatTime(closes),
        }));
      return { date: this.formatDate(dayStart), intervals };
    });
  }

  private addDays(day: Date, days: number): Date {
    return new Date(day.getFullYear(), day.getMonth(), day.getDate() + days);
  }

  private toWallClock(instant: Date): Date {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: this.region.timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(instant);
    const value = (type: Intl.DateTimeFormatPartTypes): number =>
      Number(parts.find((part: Intl.DateTimeFormatPart): boolean => part.type === type)?.value);
    return new Date(
      value("year"),
      value("month") - 1,
      value("day"),
      value("hour"),
      value("minute"),
      value("second"),
    );
  }

  private wholeDaysBetween(startOfToday: Date, moment: Date): number {
    const startOfMomentDay = new Date(moment.getFullYear(), moment.getMonth(), moment.getDate());
    return Math.round((startOfMomentDay.getTime() - startOfToday.getTime()) / millisecondsPerDay);
  }

  private formatTime(moment: Date): LocalTime {
    return `${String(moment.getHours()).padStart(2, "0")}:${String(moment.getMinutes()).padStart(2, "0")}`;
  }

  private formatDate(moment: Date): string {
    return [
      moment.getFullYear(),
      String(moment.getMonth() + 1).padStart(2, "0"),
      String(moment.getDate()).padStart(2, "0"),
    ].join("-");
  }
}

import { describe, expect, it } from "vitest";
import { PlaceNotFoundError } from "../../src/application/errors/PlaceErrors.js";
import {
  FoundPlace,
  PlaceDetailsRepository,
  PlacePhotoProvider,
  PlacePhotoReference,
} from "../../src/application/repositories/PlaceDetailsRepository.js";
import { GetPlaceDetailsService } from "../../src/application/services/GetPlaceDetailsService.js";
import { GeoCoordinate } from "../../src/domain/models/GeoCoordinate.js";
import { PlacePhoto } from "../../src/domain/models/PlaceDetails.js";
import { OpeningHoursEvaluator } from "../../src/infrastructure/openinghours/OpeningHoursEvaluator.js";
import { OpenStreetMapPlaceMapper } from "../../src/infrastructure/overpass/OpenStreetMapPlaceMapper.js";

const canaryRegion = {
  latitude: 28.1,
  longitude: -15.43,
  countryCode: "es",
  state: "Canarias",
  timeZone: "Atlantic/Canary",
};

function canaryTime(hours: number, minutes = 0): Date {
  return new Date(Date.UTC(2026, 9, 7, hours - 1, minutes));
}

describe("OpeningHoursEvaluator", (): void => {
  const weekdays = "Mo-Fr 09:00-14:00,17:00-20:00; Sa 10:00-14:00";

  it("is open during a morning interval and says when it closes", (): void => {
    const schedule = new OpeningHoursEvaluator(canaryRegion, (): Date => canaryTime(12)).evaluate(weekdays);

    expect(schedule.status).toBe("open");
    expect(schedule.nextChange).toEqual({ daysFromToday: 0, at: "14:00" });
  });

  it("uses Canary Islands time, not the server's time zone", (): void => {
    const schedule = new OpeningHoursEvaluator(canaryRegion, (): Date => canaryTime(14, 30)).evaluate(weekdays);

    expect(schedule.status).toBe("closed");
    expect(schedule.nextChange).toEqual({ daysFromToday: 0, at: "17:00" });
  });

  it("lists seven days starting today, with closed days empty", (): void => {
    const schedule = new OpeningHoursEvaluator(canaryRegion, (): Date => canaryTime(12)).evaluate(weekdays);

    expect(schedule.days).toHaveLength(7);
    expect(schedule.days[0]).toEqual({
      date: "2026-10-07",
      intervals: [
        { opens: "09:00", closes: "14:00" },
        { opens: "17:00", closes: "20:00" },
      ],
    });
    expect(schedule.days[3]?.intervals).toEqual([{ opens: "10:00", closes: "14:00" }]);
    expect(schedule.days[4]).toEqual({ date: "2026-10-11", intervals: [] });
  });

  it("keeps the raw text when the value cannot be interpreted", (): void => {
    const schedule = new OpeningHoursEvaluator(canaryRegion, (): Date => canaryTime(12)).evaluate(
      "de lunes a viernes por la mañana",
    );

    expect(schedule).toMatchObject({ isInterpreted: false, status: "unknown", days: [] });
    expect(schedule.raw).toBe("de lunes a viernes por la mañana");
  });
});

describe("OpenStreetMapPlaceMapper", (): void => {
  const mapper = new OpenStreetMapPlaceMapper(
    new OpeningHoursEvaluator(canaryRegion, (): Date => canaryTime(12)),
  );
  const coordinate = new GeoCoordinate(28.1, -15.41);

  it("translates names, category, address, contact and accessibility", (): void => {
    const place = mapper.toFoundPlace("node-1", coordinate, {
      name: "Farmacia Triana",
      amenity: "pharmacy",
      "addr:street": "Calle Mayor de Triana",
      "addr:housenumber": "12",
      "addr:postcode": "35002",
      "addr:city": "Las Palmas de Gran Canaria",
      phone: "+34 928 000 000; +34 928 111 111",
      website: "farmacia.example",
      wheelchair: "limited",
      "toilets:wheelchair": "no",
      "wheelchair:description:es": "Rampa por la calle lateral",
    });

    expect(place.details).toMatchObject({
      name: "Farmacia Triana",
      category: "Farmacia",
      address: "Calle Mayor de Triana, 12 · 35002 Las Palmas de Gran Canaria",
      phone: "+34 928 000 000",
      website: "https://farmacia.example/",
      accessibility: { entrance: "limited", toilets: "no", description: "Rampa por la calle lateral" },
      openingHours: null,
    });
    expect(place.photoReference).toBeNull();
  });

  it("ignores websites with other schemes and images outside Wikimedia Commons", (): void => {
    const place = mapper.toFoundPlace("node-2", coordinate, {
      name: "Sitio",
      website: "javascript:alert(1)",
      image: "https://tracker.example/photo.jpg",
    });

    expect(place.details.website).toBeUndefined();
    expect(place.photoReference).toBeNull();
  });

  it("finds photos from Wikimedia Commons files and Wikidata items", (): void => {
    const place = mapper.toFoundPlace("way-3", coordinate, {
      name: "Museo",
      wikimedia_commons: "File:Museo Canario.jpg",
      wikidata: "Q123",
    });

    expect(place.photoReference).toEqual({ commonsFileName: "Museo Canario.jpg", wikidataItemId: "Q123" });
    expect(place.details.accessibility).toEqual({ entrance: "unknown", toilets: "unknown" });
  });
});

describe("GetPlaceDetailsService", (): void => {
  const foundPlace: FoundPlace = {
    details: {
      id: "node-1",
      name: "Biblioteca",
      coordinate: new GeoCoordinate(28.1, -15.41),
      openingHours: null,
      accessibility: { entrance: "yes", toilets: "unknown" },
    },
    photoReference: { wikidataItemId: "Q1" },
  };

  it("shows the card without a photo when the photo lookup fails", async (): Promise<void> => {
    const service = new GetPlaceDetailsService(
      new FixedRepository(foundPlace),
      new FailingPhotoProvider(),
    );

    const details = await service.execute("node-1");

    expect(details.name).toBe("Biblioteca");
    expect(details.photo).toBeNull();
  });

  it("reports a missing place", async (): Promise<void> => {
    const service = new GetPlaceDetailsService(new FixedRepository(null), new FailingPhotoProvider());

    await expect(service.execute("node-9")).rejects.toBeInstanceOf(PlaceNotFoundError);
  });
});

class FixedRepository implements PlaceDetailsRepository {
  public constructor(private readonly place: FoundPlace | null) {}

  public async findById(_placeId: string): Promise<FoundPlace | null> {
    return this.place;
  }
}

class FailingPhotoProvider implements PlacePhotoProvider {
  public async findPhoto(_reference: PlacePhotoReference): Promise<PlacePhoto | null> {
    throw new Error("Wikimedia is down");
  }
}

import { FoundPlace, PlacePhotoReference } from "../../application/repositories/PlaceDetailsRepository.js";
import { GeoCoordinate } from "../../domain/models/GeoCoordinate.js";
import { AccessibilityAnswer, PlaceAccessibility } from "../../domain/models/PlaceDetails.js";
import { OpeningHoursEvaluator } from "../openinghours/OpeningHoursEvaluator.js";

export type OpenStreetMapTags = Readonly<Record<string, string>>;

const categoryNames: Readonly<Record<string, string>> = {
  "amenity=restaurant": "Restaurante",
  "amenity=cafe": "Cafetería",
  "amenity=bar": "Bar",
  "amenity=pub": "Bar",
  "amenity=fast_food": "Comida rápida",
  "amenity=ice_cream": "Heladería",
  "amenity=pharmacy": "Farmacia",
  "amenity=hospital": "Hospital",
  "amenity=clinic": "Centro de salud",
  "amenity=doctors": "Consulta médica",
  "amenity=dentist": "Dentista",
  "amenity=bank": "Banco",
  "amenity=atm": "Cajero automático",
  "amenity=post_office": "Oficina de correos",
  "amenity=police": "Policía",
  "amenity=townhall": "Ayuntamiento",
  "amenity=library": "Biblioteca",
  "amenity=school": "Centro educativo",
  "amenity=university": "Universidad",
  "amenity=college": "Centro de formación",
  "amenity=kindergarten": "Escuela infantil",
  "amenity=theatre": "Teatro",
  "amenity=cinema": "Cine",
  "amenity=place_of_worship": "Lugar de culto",
  "amenity=toilets": "Aseos públicos",
  "amenity=parking": "Aparcamiento",
  "amenity=fuel": "Gasolinera",
  "amenity=bus_station": "Estación de guaguas",
  "amenity=marketplace": "Mercado",
  "amenity=community_centre": "Centro cívico",
  "amenity=social_facility": "Centro de servicios sociales",
  "shop=supermarket": "Supermercado",
  "shop=convenience": "Tienda de alimentación",
  "shop=bakery": "Panadería",
  "shop=clothes": "Tienda de ropa",
  "shop=shoes": "Zapatería",
  "shop=hairdresser": "Peluquería",
  "shop=optician": "Óptica",
  "shop=mall": "Centro comercial",
  "shop=department_store": "Grandes almacenes",
  "shop=books": "Librería",
  "shop=electronics": "Tienda de electrónica",
  "shop=mobile_phone": "Tienda de telefonía",
  "shop=hardware": "Ferretería",
  "shop=butcher": "Carnicería",
  "shop=greengrocer": "Frutería",
  "tourism=museum": "Museo",
  "tourism=hotel": "Hotel",
  "tourism=apartment": "Apartamentos turísticos",
  "tourism=hostel": "Albergue",
  "tourism=attraction": "Lugar de interés",
  "tourism=viewpoint": "Mirador",
  "tourism=information": "Información turística",
  "tourism=gallery": "Galería de arte",
  "leisure=park": "Parque",
  "leisure=playground": "Parque infantil",
  "leisure=sports_centre": "Centro deportivo",
  "leisure=swimming_pool": "Piscina",
  "leisure=stadium": "Estadio",
  "natural=beach": "Playa",
  "public_transport=station": "Estación",
  "highway=bus_stop": "Parada de guagua",
  "office=government": "Oficina de la administración",
  "healthcare=centre": "Centro de salud",
};
const categoryKeys = ["amenity", "shop", "tourism", "leisure", "healthcare", "office", "public_transport", "natural", "highway"];

export class OpenStreetMapPlaceMapper {
  public constructor(private readonly openingHoursEvaluator: OpeningHoursEvaluator) {}

  public toFoundPlace(placeId: string, coordinate: GeoCoordinate, tags: OpenStreetMapTags): FoundPlace {
    const openingHours = this.firstTag(tags, ["opening_hours"]);
    const category = this.category(tags);
    const address = this.address(tags);
    const phone = this.firstTag(tags, ["phone", "contact:phone"]);
    const website = this.safeWebsite(this.firstTag(tags, ["website", "contact:website", "url"]));

    return {
      details: {
        id: placeId,
        name: this.firstTag(tags, ["name:es", "name", "brand", "operator"]) ?? category ?? "Lugar sin nombre",
        ...(category === undefined ? {} : { category }),
        ...(address === undefined ? {} : { address }),
        coordinate,
        openingHours: openingHours === undefined ? null : this.openingHoursEvaluator.evaluate(openingHours),
        ...(phone === undefined ? {} : { phone: phone.split(";")[0]!.trim() }),
        ...(website === undefined ? {} : { website }),
        accessibility: this.accessibility(tags),
      },
      photoReference: this.photoReference(tags),
    };
  }

  private category(tags: OpenStreetMapTags): string | undefined {
    for (const key of categoryKeys) {
      const value = tags[key];
      if (value === undefined) continue;
      const known = categoryNames[`${key}=${value}`];
      if (known !== undefined) return known;
      if (value !== "yes") return this.capitalize(value.replaceAll("_", " "));
    }
    return undefined;
  }

  private address(tags: OpenStreetMapTags): string | undefined {
    const street = [tags["addr:street"], tags["addr:housenumber"]]
      .filter((part: string | undefined): part is string => part !== undefined)
      .join(", ");
    const town = [tags["addr:postcode"], tags["addr:city"]]
      .filter((part: string | undefined): part is string => part !== undefined)
      .join(" ");
    const address = [street, town].filter((part: string): boolean => part.length > 0).join(" · ");
    return address.length > 0 ? address : undefined;
  }

  private accessibility(tags: OpenStreetMapTags): PlaceAccessibility {
    const description = this.firstTag(tags, ["wheelchair:description:es", "wheelchair:description"]);
    return {
      entrance: this.accessibilityAnswer(tags["wheelchair"]),
      toilets: this.accessibilityAnswer(tags["toilets:wheelchair"]),
      ...(description === undefined ? {} : { description }),
    };
  }

  private accessibilityAnswer(value: string | undefined): AccessibilityAnswer {
    if (value === "yes" || value === "designated") return "yes";
    if (value === "limited") return "limited";
    if (value === "no") return "no";
    return "unknown";
  }

  private photoReference(tags: OpenStreetMapTags): PlacePhotoReference | null {
    const commonsFileName =
      this.commonsFileFromTag(tags["wikimedia_commons"]) ?? this.commonsFileFromUrl(tags["image"]);
    const wikidataItemId = /^Q\d+$/.test(tags["wikidata"] ?? "") ? tags["wikidata"] : undefined;
    if (commonsFileName === undefined && wikidataItemId === undefined) return null;
    return {
      ...(commonsFileName === undefined ? {} : { commonsFileName }),
      ...(wikidataItemId === undefined ? {} : { wikidataItemId }),
    };
  }

  private commonsFileFromTag(value: string | undefined): string | undefined {
    return value?.startsWith("File:") ? value.slice("File:".length) : undefined;
  }

  private commonsFileFromUrl(value: string | undefined): string | undefined {
    const match = value?.match(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:(.+)$/);
    return match?.[1] === undefined ? undefined : decodeURIComponent(match[1]);
  }

  private safeWebsite(value: string | undefined): string | undefined {
    if (value === undefined) return undefined;
    const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    try {
      const url = new URL(withScheme);
      return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : undefined;
    } catch {
      return undefined;
    }
  }

  private firstTag(tags: OpenStreetMapTags, keys: readonly string[]): string | undefined {
    for (const key of keys) {
      const value = tags[key]?.trim();
      if (value !== undefined && value.length > 0) return value;
    }
    return undefined;
  }

  private capitalize(value: string): string {
    return value.charAt(0).toLocaleUpperCase("es") + value.slice(1);
  }
}

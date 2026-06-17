import { Request, Response, Router } from "express";

const overpassUrl = "http://localhost:12345/api/interpreter";

interface Tag {
  key: string;
  value: string;
}

interface Node {
  id: number;
  lat: number;
  lon: number;
  tags: Tag[];
}

interface OverpassElement {
  id: number;
  lat: number;
  lon: number;
  tags?: Record<string, string>;
}

function distance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat: number = ((lat2 - lat1) * Math.PI) / 180;
  const dLon: number = ((lon2 - lon1) * Math.PI) / 180;
  const a: number =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function createNearbyNodesRouter(): Router {
  const router = Router();

  router.get("/", async (req: Request, res: Response): Promise<void> => {
    const originLatitude: number = Number(req.query["originLatitude"]);
    const originLongitude: number = Number(req.query["originLongitude"]);
    const destinationLatitude: number = Number(req.query["destinationLatitude"]);
    const destinationLongitude: number = Number(req.query["destinationLongitude"]);

    if (
      req.query["originLatitude"] === undefined ||
      req.query["originLongitude"] === undefined ||
      req.query["destinationLatitude"] === undefined ||
      req.query["destinationLongitude"] === undefined ||
      isNaN(originLatitude) ||
      isNaN(originLongitude) ||
      isNaN(destinationLatitude) ||
      isNaN(destinationLongitude)
    ) {
      res.status(400).json({ error: "Invalid coordinates." });
      return;
    }

    const south: number = Math.min(originLatitude, destinationLatitude) - 0.3 / 111;
    const north: number = Math.max(originLatitude, destinationLatitude) + 0.3 / 111;
    const west: number =
      Math.min(originLongitude, destinationLongitude) -
      0.3 / (111 * Math.cos((((originLatitude + destinationLatitude) / 2) * Math.PI) / 180));
    const east: number =
      Math.max(originLongitude, destinationLongitude) +
      0.3 / (111 * Math.cos((((originLatitude + destinationLatitude) / 2) * Math.PI) / 180));
    const query: string = `[out:json][timeout:60];way["highway"](${south},${west},${north},${east});node(w);out;`;

    try {
      const response = await fetch(overpassUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ data: query }),
      });
      if (!response.ok) {
        res.status(502).json({ error: "Overpass error." });
        return;
      }
      const data = (await response.json()) as { elements: OverpassElement[] };

      const nodes: Node[] = [];
      for (const element of data.elements) {
        const tags: Tag[] = [];
        if (element.tags) {
          for (const key of Object.keys(element.tags)) {
            const entry = Object.entries(element.tags).find((e: [string, string]): boolean => e[0] === key);
            if (entry) {
              tags.push({ key: entry[0], value: entry[1] });
            }
          }
        }
        nodes.push({ id: element.id, lat: element.lat, lon: element.lon, tags: tags });
      }

      const nearbyNodes: Node[] = [];
      for (const node of nodes) {
        if (
          distance(originLatitude, originLongitude, node.lat, node.lon) <= 5 ||
          distance(destinationLatitude, destinationLongitude, node.lat, node.lon) <= 5
        ) {
          nearbyNodes.push(node);
        }
      }

      nearbyNodes.sort(
        (a: Node, b: Node): number =>
          distance(originLatitude, originLongitude, a.lat, a.lon) -
          distance(originLatitude, originLongitude, b.lat, b.lon),
      );

      res.json({ nodes: nearbyNodes });
    } catch {
      res.status(502).json({ error: "Overpass error." });
    }
  });

  return router;
}

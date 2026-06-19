import { Request, Response, Router } from "express";

const overpassUrl = "http://localhost:12345/api/interpreter";

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  nodes?: number[];
}

interface GraphNode {
  id: number;
  lat: number;
  lon: number;
}

interface Edge {
  from: number;
  to: number;
  distance: number;
}

function distance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat: number = ((lat2 - lat1) * Math.PI) / 180;
  const dLon: number = ((lon2 - lon1) * Math.PI) / 180;
  const a: number =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findNode(nodes: GraphNode[], id: number): GraphNode | undefined {
  for (const node of nodes) {
    if (node.id === id) {
      return node;
    }
  }
  return undefined;
}

function closestNode(nodes: GraphNode[], lat: number, lon: number): GraphNode {
  let closest: GraphNode = nodes[0]!;
  for (const node of nodes) {
    if (distance(lat, lon, node.lat, node.lon) < distance(lat, lon, closest.lat, closest.lon)) {
      closest = node;
    }
  }
  return closest;
}

function shortestPath(nodes: GraphNode[], edges: Edge[], start: number, end: number): number[] {
  const distances: number[][] = [];
  const previous: number[][] = [];
  const visited: number[] = [];

  for (const node of nodes) {
    distances.push([node.id, Infinity]);
    previous.push([node.id, -1]);
  }
  for (const entry of distances) {
    if (entry[0] === start) {
      entry[1] = 0;
    }
  }

  while (visited.length < nodes.length) {
    let current: number[] | undefined;
    for (const entry of distances) {
      if (!visited.includes(entry[0]!) && (current === undefined || entry[1]! < current[1]!)) {
        current = entry;
      }
    }
    if (current === undefined || current[1] === Infinity) {
      break;
    }
    visited.push(current[0]!);
    if (current[0] === end) {
      break;
    }

    for (const edge of edges) {
      if (edge.from === current[0]) {
        for (const entry of distances) {
          if (entry[0] === edge.to && current[1]! + edge.distance < entry[1]!) {
            entry[1] = current[1]! + edge.distance;
            for (const prev of previous) {
              if (prev[0] === edge.to) {
                prev[1] = current[0]!;
              }
            }
          }
        }
      }
    }
  }

  const path: number[] = [];
  let step: number = end;
  while (step !== -1) {
    path.unshift(step);
    let next: number = -1;
    for (const prev of previous) {
      if (prev[0] === step) {
        next = prev[1]!;
      }
    }
    step = next;
  }
  if (path[0] !== start) {
    return [];
  }
  return path;
}

export function createRouteRouter(): Router {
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
    const query: string = `[out:json][timeout:60];way["highway"](${south},${west},${north},${east});(._;>;);out;`;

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

      const nodes: GraphNode[] = [];
      for (const element of data.elements) {
        if (element.type === "node") {
          nodes.push({ id: element.id, lat: element.lat!, lon: element.lon! });
        }
      }

      const edges: Edge[] = [];
      for (const element of data.elements) {
        if (element.type === "way" && element.nodes) {
          for (let i = 0; i < element.nodes.length - 1; i++) {
            const a = findNode(nodes, element.nodes[i]!);
            const b = findNode(nodes, element.nodes[i + 1]!);
            if (a && b) {
              const d: number = distance(a.lat, a.lon, b.lat, b.lon);
              edges.push({ from: a.id, to: b.id, distance: d });
              edges.push({ from: b.id, to: a.id, distance: d });
            }
          }
        }
      }

      if (nodes.length === 0) {
        res.status(404).json({ error: "No streets found." });
        return;
      }

      const start: GraphNode = closestNode(nodes, originLatitude, originLongitude);
      const end: GraphNode = closestNode(nodes, destinationLatitude, destinationLongitude);
      const path: number[] = shortestPath(nodes, edges, start.id, end.id);

      if (path.length === 0) {
        res.status(404).json({ error: "No route found." });
        return;
      }

      const points: number[][] = [];
      let total: number = 0;
      for (let i = 0; i < path.length; i++) {
        const node = findNode(nodes, path[i]!)!;
        points.push([node.lat, node.lon]);
        if (i > 0) {
          const before = findNode(nodes, path[i - 1]!)!;
          total = total + distance(before.lat, before.lon, node.lat, node.lon);
        }
      }

      res.json({ distance: total, points: points });
    } catch {
      res.status(502).json({ error: "Overpass error." });
    }
  });

  return router;
}

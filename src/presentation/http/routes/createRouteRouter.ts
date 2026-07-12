import { Request, Response, Router } from "express";
import { Environment } from "../../../config/Environment.js";

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  nodes?: number[];
}

export interface GraphNode {
  id: number;
  lat: number;
  lon: number;
}

export interface Edge {
  from: number;
  to: number;
  distance: number;
}

export function distance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat: number = ((lat2 - lat1) * Math.PI) / 180;
  const dLon: number = ((lon2 - lon1) * Math.PI) / 180;
  const a: number =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function closestNode(nodes: Map<number, GraphNode>, lat: number, lon: number): GraphNode | undefined {
  let closest: GraphNode | undefined;
  let closestDistance: number = Infinity;
  for (const node of nodes.values()) {
    const d: number = distance(lat, lon, node.lat, node.lon);
    if (d < closestDistance) {
      closest = node;
      closestDistance = d;
    }
  }
  return closest;
}

export function shortestPath(nodes: Map<number, GraphNode>, edges: Map<number, Edge[]>, start: number, end: number): number[] {
  const distances = new Map<number, number>();
  const previous = new Map<number, number>();
  const visited = new Set<number>();
  const pending = new Set<number>([start]);

  distances.set(start, 0);

  while (pending.size > 0) {
    let current: number = -1;
    for (const id of pending) {
      if (current === -1 || distances.get(id)! < distances.get(current)!) {
        current = id;
      }
    }
    pending.delete(current);
    visited.add(current);
    if (current === end) {
      break;
    }

    for (const edge of edges.get(current) ?? []) {
      if (visited.has(edge.to)) {
        continue;
      }
      const newDistance: number = distances.get(current)! + edge.distance;
      if (newDistance < (distances.get(edge.to) ?? Infinity)) {
        distances.set(edge.to, newDistance);
        previous.set(edge.to, current);
        pending.add(edge.to);
      }
    }
  }

  if (!visited.has(end)) {
    return [];
  }
  const path: number[] = [];
  let step: number | undefined = end;
  while (step !== undefined) {
    path.unshift(step);
    step = previous.get(step);
  }
  return path;
}

export function createRouteRouter(environment: Environment): Router {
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

    const south: number = Math.min(originLatitude, destinationLatitude) - environment.OVERPASS_SEARCH_RADIUS_KM / 111;
    const north: number = Math.max(originLatitude, destinationLatitude) + environment.OVERPASS_SEARCH_RADIUS_KM / 111;
    const west: number =
      Math.min(originLongitude, destinationLongitude) -
      environment.OVERPASS_SEARCH_RADIUS_KM / (111 * Math.cos((((originLatitude + destinationLatitude) / 2) * Math.PI) / 180));
    const east: number =
      Math.max(originLongitude, destinationLongitude) +
      environment.OVERPASS_SEARCH_RADIUS_KM / (111 * Math.cos((((originLatitude + destinationLatitude) / 2) * Math.PI) / 180));
    const query: string = `[out:json][timeout:60];way["highway"](${south},${west},${north},${east});(._;>;);out;`;

    try {
      const response = await fetch(environment.OVERPASS_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ data: query }),
      });
      if (!response.ok) {
        res.status(502).json({ error: "Overpass error." });
        return;
      }
      const data = (await response.json()) as { elements: OverpassElement[] };

      const nodes = new Map<number, GraphNode>();
      for (const element of data.elements) {
        if (element.type === "node") {
          nodes.set(element.id, { id: element.id, lat: element.lat!, lon: element.lon! });
        }
      }

      const edges = new Map<number, Edge[]>();
      for (const element of data.elements) {
        if (element.type === "way" && element.nodes) {
          for (let i = 0; i < element.nodes.length - 1; i++) {
            const a = nodes.get(element.nodes[i]!);
            const b = nodes.get(element.nodes[i + 1]!);
            if (a && b) {
              const d: number = distance(a.lat, a.lon, b.lat, b.lon);
              if (!edges.has(a.id)) {
                edges.set(a.id, []);
              }
              if (!edges.has(b.id)) {
                edges.set(b.id, []);
              }
              edges.get(a.id)!.push({ from: a.id, to: b.id, distance: d });
              edges.get(b.id)!.push({ from: b.id, to: a.id, distance: d });
            }
          }
        }
      }

      const start = closestNode(nodes, originLatitude, originLongitude);
      const end = closestNode(nodes, destinationLatitude, destinationLongitude);
      if (!start || !end) {
        res.status(404).json({ error: "No streets found." });
        return;
      }
      const path: number[] = shortestPath(nodes, edges, start.id, end.id);

      if (path.length === 0) {
        res.status(404).json({ error: "No route found." });
        return;
      }

      const points: number[][] = [];
      let total: number = 0;
      for (let i = 0; i < path.length; i++) {
        const node = nodes.get(path[i]!)!;
        points.push([node.lat, node.lon]);
        if (i > 0) {
          const before = nodes.get(path[i - 1]!)!;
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

import { describe, expect, it } from "vitest";
import { closestNode, distance, Edge, GraphNode, shortestPath } from "../src/presentation/http/routes/createRouteRouter.js";

function addEdge(edges: Map<number, Edge[]>, from: number, to: number, length: number): void {
  if (!edges.has(from)) {
    edges.set(from, []);
  }
  if (!edges.has(to)) {
    edges.set(to, []);
  }
  edges.get(from)!.push({ from: from, to: to, distance: length });
  edges.get(to)!.push({ from: to, to: from, distance: length });
}

function createNodes(): Map<number, GraphNode> {
  const nodes = new Map<number, GraphNode>();
  nodes.set(1, { id: 1, lat: 28.1, lon: -15.4 });
  nodes.set(2, { id: 2, lat: 28.101, lon: -15.4 });
  nodes.set(3, { id: 3, lat: 28.101, lon: -15.399 });
  nodes.set(4, { id: 4, lat: 28.1, lon: -15.399 });
  nodes.set(5, { id: 5, lat: 28.2, lon: -15.5 });
  return nodes;
}

describe("distance", (): void => {
  it("is zero for the same point", (): void => {
    expect(distance(28.1, -15.4, 28.1, -15.4)).toBe(0);
  });

  it("measures one thousandth of a degree of latitude as about 111 meters", (): void => {
    expect(distance(28.1, -15.4, 28.101, -15.4)).toBeCloseTo(0.111, 2);
  });
});

describe("closestNode", (): void => {
  it("returns the nearest node", (): void => {
    expect(closestNode(createNodes(), 28.1009, -15.3992)?.id).toBe(3);
  });

  it("returns undefined without nodes", (): void => {
    expect(closestNode(new Map<number, GraphNode>(), 28.1, -15.4)).toBeUndefined();
  });
});

describe("shortestPath", (): void => {
  it("takes the shorter of two ways", (): void => {
    const edges = new Map<number, Edge[]>();
    addEdge(edges, 1, 2, 0.1);
    addEdge(edges, 2, 3, 0.1);
    addEdge(edges, 1, 4, 0.1);
    addEdge(edges, 4, 3, 0.5);

    expect(shortestPath(createNodes(), edges, 1, 3)).toEqual([1, 2, 3]);
  });

  it("returns only the start when start and end are the same", (): void => {
    expect(shortestPath(createNodes(), new Map<number, Edge[]>(), 1, 1)).toEqual([1]);
  });

  it("returns an empty path when the end cannot be reached", (): void => {
    const edges = new Map<number, Edge[]>();
    addEdge(edges, 1, 2, 0.1);

    expect(shortestPath(createNodes(), edges, 1, 5)).toEqual([]);
  });
});

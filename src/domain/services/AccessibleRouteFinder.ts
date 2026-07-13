import { AccessibleRoute } from "../models/AccessibleRoute.js";
import { StreetGraph } from "../models/StreetGraph.js";
import { StreetNode } from "../models/StreetNode.js";
import { StreetSegment } from "../models/StreetSegment.js";
import { MinimumPriorityQueue } from "./MinimumPriorityQueue.js";

interface RouteCandidate {
  readonly stateKey: string;
  readonly previousNodeId?: string;
  readonly nodeId: string;
}

interface ReconstructedRoute {
  readonly nodes: readonly StreetNode[];
  readonly segments: readonly StreetSegment[];
}

export class AccessibleRouteFinder {
  public findRoute(
    graph: StreetGraph,
    originNode: StreetNode,
    destinationNode: StreetNode,
  ): AccessibleRoute | undefined {
    const frontier = new MinimumPriorityQueue<RouteCandidate>();
    const originStateKey = this.createStateKey(undefined, originNode.id);
    const travelledCosts = new Map<string, number>([[originStateKey, 0]]);
    const previousStateKeys = new Map<string, string>();
    const traversedSegments = new Map<string, StreetSegment>();
    const candidatesByState = new Map<string, RouteCandidate>();
    const visitedStateKeys = new Set<string>();
    const originCandidate: RouteCandidate = {
      stateKey: originStateKey,
      nodeId: originNode.id,
    };

    candidatesByState.set(originStateKey, originCandidate);
    frontier.enqueue(
      originCandidate,
      originNode.coordinate.distanceTo(destinationNode.coordinate),
    );

    while (!frontier.isEmpty) {
      const candidate = frontier.dequeue();
      if (candidate === undefined || visitedStateKeys.has(candidate.stateKey)) {
        continue;
      }

      const currentNode = graph.findNodeById(candidate.nodeId);
      const currentCost = travelledCosts.get(candidate.stateKey);

      if (currentNode === undefined || currentCost === undefined) {
        continue;
      }

      if (currentNode.id === destinationNode.id) {
        const reconstructedRoute = this.reconstructRoute(
          graph,
          originStateKey,
          candidate.stateKey,
          candidatesByState,
          previousStateKeys,
          traversedSegments,
        );
        return reconstructedRoute === undefined
          ? undefined
          : this.describeRoute(reconstructedRoute);
      }

      visitedStateKeys.add(candidate.stateKey);

      for (const segment of currentNode.outgoingSegments) {
        const nextNode = graph.findNodeById(segment.destinationNodeId);
        if (nextNode === undefined) {
          continue;
        }

        const nextStateKey = this.createStateKey(currentNode.id, nextNode.id);
        const candidateCost = currentCost + segment.distanceMeters;
        const knownCost =
          travelledCosts.get(nextStateKey) ?? Number.POSITIVE_INFINITY;
        if (candidateCost >= knownCost) {
          continue;
        }

        const nextCandidate: RouteCandidate = {
          stateKey: nextStateKey,
          previousNodeId: currentNode.id,
          nodeId: nextNode.id,
        };
        travelledCosts.set(nextStateKey, candidateCost);
        previousStateKeys.set(nextStateKey, candidate.stateKey);
        traversedSegments.set(nextStateKey, segment);
        candidatesByState.set(nextStateKey, nextCandidate);
        frontier.enqueue(
          nextCandidate,
          candidateCost +
            nextNode.coordinate.distanceTo(destinationNode.coordinate),
        );
      }
    }

    return undefined;
  }

  private reconstructRoute(
    graph: StreetGraph,
    originStateKey: string,
    destinationStateKey: string,
    candidatesByState: ReadonlyMap<string, RouteCandidate>,
    previousStateKeys: ReadonlyMap<string, string>,
    traversedSegments: ReadonlyMap<string, StreetSegment>,
  ): ReconstructedRoute | undefined {
    const nodes: StreetNode[] = [];
    const segments: StreetSegment[] = [];
    let stateKey: string | undefined = destinationStateKey;

    while (stateKey !== undefined) {
      const candidate = candidatesByState.get(stateKey);
      const node =
        candidate === undefined ? undefined : graph.findNodeById(candidate.nodeId);
      if (candidate === undefined || node === undefined) {
        return undefined;
      }

      nodes.push(node);
      const segment = traversedSegments.get(stateKey);
      if (segment !== undefined) {
        segments.push(segment);
      }
      if (stateKey === originStateKey) {
        return { nodes: nodes.reverse(), segments: segments.reverse() };
      }
      stateKey = previousStateKeys.get(stateKey);
    }

    return undefined;
  }

  private describeRoute(route: ReconstructedRoute): AccessibleRoute {
    const totalCost = route.segments.reduce(
      (cost: number, segment: StreetSegment): number => cost + segment.distanceMeters,
      0,
    );

    return new AccessibleRoute({
      nodes: route.nodes,
      segments: route.segments,
      totalCost,
    });
  }

  private createStateKey(
    previousNodeId: string | undefined,
    nodeId: string,
  ): string {
    return `${previousNodeId ?? "origin"}->${nodeId}`;
  }
}

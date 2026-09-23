import { AccessibleRoute } from "../models/AccessibleRoute.js";
import { StreetGraph } from "../models/StreetGraph.js";
import { StreetNode } from "../models/StreetNode.js";
import { StreetSegment } from "../models/StreetSegment.js";
import { AccessibilityCostPolicy } from "./accessibility/AccessibilityCostPolicy.js";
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
    costPolicy: AccessibilityCostPolicy,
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
      const previousNode =
        candidate.previousNodeId === undefined
          ? undefined
          : graph.findNodeById(candidate.previousNodeId);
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
          : this.describeRoute(reconstructedRoute, costPolicy);
      }

      visitedStateKeys.add(candidate.stateKey);

      for (const segment of currentNode.outgoingSegments) {
        const nextNode = graph.findNodeById(segment.destinationNodeId);
        if (nextNode === undefined) {
          continue;
        }

        const evaluation = costPolicy.evaluate({
          fromNode: currentNode,
          toNode: nextNode,
          segment,
          ...(previousNode === undefined ? {} : { previousNode }),
          ...(traversedSegments.get(candidate.stateKey) === undefined
            ? {}
            : { previousSegment: traversedSegments.get(candidate.stateKey)! }),
        });
        if (!evaluation.traversable) {
          continue;
        }

        const nextStateKey = this.createStateKey(currentNode.id, nextNode.id);
        const candidateCost = currentCost + evaluation.cost;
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

  private describeRoute(
    route: ReconstructedRoute,
    costPolicy: AccessibilityCostPolicy,
  ): AccessibleRoute {
    let totalCost = 0;
    let knownAttributes = 0;
    let evaluatedAttributes = 0;
    const warningCodes = new Set<
      ReturnType<AccessibilityCostPolicy["evaluate"]>["warningCodes"][number]
    >();
    const communityObstacleIds = new Set<string>();
    const segmentDataCoverage: number[] = [];

    route.segments.forEach((segment: StreetSegment, index: number): void => {
      const fromNode = route.nodes[index];
      const toNode = route.nodes[index + 1];
      if (fromNode === undefined || toNode === undefined) {
        return;
      }
      const evaluation = costPolicy.evaluate({
        fromNode,
        toNode,
        segment,
        ...(route.nodes[index - 1] === undefined
          ? {}
          : { previousNode: route.nodes[index - 1]! }),
        ...(route.segments[index - 1] === undefined
          ? {}
          : { previousSegment: route.segments[index - 1]! }),
      });
      totalCost += evaluation.cost;
      segmentDataCoverage.push(
        evaluation.evaluatedAttributes === 0 ? 1 : evaluation.knownAttributes / evaluation.evaluatedAttributes,
      );
      knownAttributes += evaluation.knownAttributes;
      evaluatedAttributes += evaluation.evaluatedAttributes;
      evaluation.warningCodes.forEach((code): void => {
        warningCodes.add(code);
      });
      segment.accessibility.routeImpacts?.forEach((impact): void => {
        communityObstacleIds.add(impact.sourceId);
      });
    });

    return new AccessibleRoute({
      nodes: route.nodes,
      segments: route.segments,
      profile: costPolicy.profileType,
      totalCost,
      dataCoverage:
        evaluatedAttributes === 0 ? 1 : knownAttributes / evaluatedAttributes,
      segmentDataCoverage,
      warningCodes: Array.from(warningCodes),
      communityObstacleIds: Array.from(communityObstacleIds),
    });
  }

  private createStateKey(
    previousNodeId: string | undefined,
    nodeId: string,
  ): string {
    return `${previousNodeId ?? "origin"}->${nodeId}`;
  }
}

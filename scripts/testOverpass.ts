const overpassApiUrl = "https://overpass-api.de/api/interpreter";
const searchRadiusMeters = 1000;
const overpassQuery = `[out:json][timeout:60];
node["name"="Tamaraceite"]["place"](27.9,-15.6,28.2,-15.3)->.center;
node(around.center:${searchRadiusMeters});
out;`;

interface OverpassNode {
  readonly id: number;
  readonly latitude: number;
  readonly longitude: number;
  readonly tags: Readonly<Record<string, string>>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toStringRecord(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  const tags: Record<string, string> = {};
  for (const [key, tagValue] of Object.entries(value)) {
    if (typeof tagValue === "string") tags[key] = tagValue;
  }
  return tags;
}

function toOverpassNode(element: unknown): OverpassNode | null {
  if (!isRecord(element) || element["type"] !== "node") return null;
  const { id, lat, lon, tags } = element;
  if (typeof id !== "number" || typeof lat !== "number" || typeof lon !== "number") return null;
  return { id, latitude: lat, longitude: lon, tags: toStringRecord(tags) };
}

async function fetchNodesAroundTamaraceite(): Promise<OverpassNode[]> {
  const response: Response = await fetch(overpassApiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "wayable-backend",
    },
    body: new URLSearchParams({ data: overpassQuery }),
  });
  if (!response.ok) {
    throw new Error(`Overpass answered with HTTP ${response.status}.`);
  }
  const body: unknown = await response.json();
  if (!isRecord(body) || !Array.isArray(body["elements"])) {
    throw new Error("Overpass returned an unexpected response.");
  }
  return body["elements"]
    .map((element: unknown): OverpassNode | null => toOverpassNode(element))
    .filter((node: OverpassNode | null): node is OverpassNode => node !== null);
}

function formatNode(node: OverpassNode): string {
  const tags: string = Object.entries(node.tags)
    .map(([key, value]: [string, string]): string => `${key}=${value}`)
    .join(", ");
  return `${node.id} (${node.latitude}, ${node.longitude}) ${tags}`;
}

async function main(): Promise<void> {
  const nodes: OverpassNode[] = await fetchNodesAroundTamaraceite();
  const taggedNodes: OverpassNode[] = nodes.filter(
    (node: OverpassNode): boolean => Object.keys(node.tags).length > 0,
  );
  for (const node of taggedNodes) {
    console.log(formatNode(node));
  }
  console.log(`\n${taggedNodes.length} tagged nodes of ${nodes.length} within ${searchRadiusMeters} m of Tamaraceite.`);
}

main().catch((error: unknown): void => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

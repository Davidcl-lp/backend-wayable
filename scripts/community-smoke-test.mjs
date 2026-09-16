import { PrismaClient } from "@prisma/client";
import sharp from "sharp";

const apiBaseUrl = process.env.API_BASE_URL ?? "http://localhost:8000/api";
const runId = Date.now();
const password = "CommunityTest!2026";

async function request(path, options = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${options.method ?? "GET"} ${path} failed (${response.status}): ${JSON.stringify(body)}`);
  }
  return body;
}

async function register(role, profile) {
  return request("/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: `community-${role}-${runId}@example.com`,
      displayName: `Community ${role}`,
      password,
      accessibilityProfiles: [profile],
      healthDataConsent: true,
      confirmsMinimumAge: true,
    }),
  });
}

function authenticatedJson(token, body, method = "POST") {
  return {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  };
}

const [author, voterOne, voterTwo] = await Promise.all([
  register("author", "wheelchair"),
  register("voter-one", "visual_impairment"),
  register("voter-two", "reduced_mobility"),
]);

const imageForm = new FormData();
const imageBuffer = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#087f62" } }).png().toBuffer();
imageForm.append("image", new Blob([imageBuffer], { type: "image/png" }), "obstacle.png");
const evidence = await request("/obstacles/evidence", {
  method: "POST",
  headers: { Authorization: `Bearer ${author.accessToken}` },
  body: imageForm,
});

const now = new Date().toISOString();
const obstacle = await request("/obstacles", authenticatedJson(author.accessToken, {
  type: "blocked_passage",
  description: "Temporary community smoke test obstacle",
  reportedLatitude: 28.1235,
  reportedLongitude: -15.4363,
  snappedLatitude: 28.12351,
  snappedLongitude: -15.43631,
  locationAccuracyMeters: 4,
  snapDistanceMeters: 1.5,
  osmWayId: `smoke-way-${runId}`,
  segmentStartNodeId: `smoke-start-${runId}`,
  segmentEndNodeId: `smoke-end-${runId}`,
  affectedSide: "whole_width",
  affectedDirection: "both",
  affectedRadiusMeters: 3,
  blocksPassage: true,
  canBeBypassed: false,
  permanence: "unknown",
  observedAt: now,
  evidence,
}));

const firstVote = await request(`/obstacles/${obstacle.id}/vote`, authenticatedJson(voterOne.accessToken, {
  value: "confirm_present",
  observedAt: now,
}, "PUT"));
const verified = await request(`/obstacles/${obstacle.id}/vote`, authenticatedJson(voterTwo.accessToken, {
  value: "confirm_present",
  observedAt: now,
}, "PUT"));
const authorProfile = await request("/obstacles/me/profile", {
  headers: { Authorization: `Bearer ${author.accessToken}` },
});
const afterRemoval = await request(`/obstacles/${obstacle.id}/vote`, {
  method: "DELETE",
  headers: { Authorization: `Bearer ${voterTwo.accessToken}` },
});
const revised = await request(`/obstacles/${obstacle.id}`, authenticatedJson(author.accessToken, {
  type: "blocked_passage",
  description: "Corrected community smoke test obstacle",
  affectedSide: "whole_width",
  affectedDirection: "both",
  affectedRadiusMeters: 4,
  blocksPassage: true,
  canBeBypassed: false,
  permanence: "unknown",
}, "PATCH"));
const listed = await request("/obstacles?south=28&west=-15.6&north=28.3&east=-15.2");

if (firstVote.status !== "pending") throw new Error(`Expected pending after one vote, received ${firstVote.status}`);
if (verified.status !== "verified") throw new Error(`Expected verified after two votes, received ${verified.status}`);
if (afterRemoval.status !== "pending") throw new Error(`Expected pending after removing one vote, received ${afterRemoval.status}`);
if (revised.description !== "Corrected community smoke test obstacle") throw new Error("Author revision was not persisted.");
if (!listed.some((item) => item.id === obstacle.id)) throw new Error("Created obstacle was not returned by bounds query.");
if (authorProfile.positiveEvidence < 1) throw new Error("Stable consensus did not update author reputation.");

console.log(JSON.stringify({
  result: "community-smoke-test-passed",
  obstacleId: obstacle.id,
  lifecycle: [obstacle.status, firstVote.status, verified.status, afterRemoval.status, revised.status],
  authorScore: authorProfile.score,
  evidenceStored: verified.evidenceImageUrls.length === 1,
}));

const prisma = new PrismaClient();
try {
  await prisma.user.deleteMany({
    where: {
      email: {
        startsWith: "community-",
        endsWith: "@example.com",
      },
    },
  });
} finally {
  await prisma.$disconnect();
}

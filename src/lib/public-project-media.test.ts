import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canServePublicProjectPhoto,
  canServePublicProjectVideo,
  type PublicProjectMediaQueries,
} from "./public-project-media.server";

function fakeQueries(allowed: Partial<Record<keyof PublicProjectMediaQueries, string>> = {}) {
  const calls: string[] = [];
  const queries: PublicProjectMediaQueries = {
    async hasPublishedImage(path) { calls.push(`image:${path}`); return allowed.hasPublishedImage === path; },
    async hasPublishedPoster(path) { calls.push(`poster:${path}`); return allowed.hasPublishedPoster === path; },
    async hasPublishedReview(path) { calls.push(`review:${path}`); return allowed.hasPublishedReview === path; },
    async hasPublishedLegacyReview(path) { calls.push(`legacy:${path}`); return allowed.hasPublishedLegacyReview === path; },
    async hasPublishedVideo(path) { calls.push(`video:${path}`); return allowed.hasPublishedVideo === path; },
  };
  return { calls, queries };
}

test("serves a photo linked to a published project", async () => {
  const { queries } = fakeQueries({ hasPublishedImage: "project/photo.jpg" });
  assert.equal(await canServePublicProjectPhoto(queries, "project/photo.jpg"), true);
});

test("serves a poster linked to a published project", async () => {
  const { queries } = fakeQueries({ hasPublishedPoster: "project/poster.jpg" });
  assert.equal(await canServePublicProjectPhoto(queries, "project/poster.jpg"), true);
});

test("serves a published client review photo", async () => {
  const { queries } = fakeQueries({ hasPublishedReview: "reviews/client.jpg" });
  assert.equal(await canServePublicProjectPhoto(queries, "reviews/client.jpg"), true);
});

test("serves only the specifically linked legacy review photo", async () => {
  const path = "6415eed6-2be1-4060-8611-f2541e8e9026/ev7-review-profi.jpg";
  const { queries } = fakeQueries({ hasPublishedLegacyReview: path });
  assert.equal(await canServePublicProjectPhoto(queries, path), true);
  assert.equal(await canServePublicProjectPhoto(queries, "reviews/other-legacy.jpg"), false);
});

test("denies unlinked and unpublished photos", async () => {
  const { queries } = fakeQueries();
  assert.equal(await canServePublicProjectPhoto(queries, "project/private.jpg"), false);
});

test("serves only video linked to a published project", async () => {
  const { queries } = fakeQueries({ hasPublishedVideo: "project/tour.mp4" });
  assert.equal(await canServePublicProjectVideo(queries, "project/tour.mp4"), true);
  assert.equal(await canServePublicProjectVideo(queries, "project/private.mp4"), false);
});

test("checks every allowed photo source with the exact requested path", async () => {
  const { calls, queries } = fakeQueries();
  await canServePublicProjectPhoto(queries, "project/exact.jpg");
  assert.deepEqual(calls.sort(), [
    "image:project/exact.jpg",
    "legacy:project/exact.jpg",
    "poster:project/exact.jpg",
    "review:project/exact.jpg",
  ]);
});

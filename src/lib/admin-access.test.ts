import { test } from "node:test";
import assert from "node:assert/strict";
import { existingAdminAccess } from "./admin-access.server";

test("existing administrator retains access through their verified identity", async () => {
  const result = await existingAdminAccess(async (userId) => {
    assert.equal(userId, "existing-admin");
    return { data: true, error: null };
  }, "existing-admin");
  assert.deepEqual(result, { granted: true, reason: "ok" });
});

test("ordinary account cannot become administrator even with no administrators", async () => {
  const result = await existingAdminAccess(async () => ({ data: false, error: null }), "ordinary-user");
  assert.deepEqual(result, { granted: false, reason: "exists" });
});

test("failed and malformed role checks never grant administrator access", async () => {
  for (const response of [{ data: true, error: { message: "unavailable" } }, { data: null, error: null }, { data: "true", error: null }]) {
    assert.equal((await existingAdminAccess(async () => response, "ordinary-user")).granted, false);
  }
});
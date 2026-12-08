import test from "node:test";
import assert from "node:assert/strict";
import { budget, queue, shiftStart } from "../server/shift.ts";

const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute);
const now = Date.parse("2026-12-08T12:00:00Z");
const HOUR = 3600;

const account = (...windows) => ({ providerId: "claude", status: "available", windows });
const weekly = (usedPct, hoursLeft) => ({
  label: "Weekly",
  usedPct,
  durationSeconds: 168 * HOUR,
  resetsAt: new Date(now + hoursLeft * HOUR * 1000).toISOString(),
});
const chore = (id, enabled = true) => ({ id, enabled, provider: "claude/opus" });

test("a shift inside one day starts that day", () => {
  assert.deepEqual(shiftStart(at(8, 2, 30), "01:00", "07:00"), at(8, 1));
  assert.equal(shiftStart(at(8, 7), "01:00", "07:00"), null);
  assert.equal(shiftStart(at(8, 0, 59), "01:00", "07:00"), null);
});

test("a shift across midnight keeps the evening it started on", () => {
  assert.deepEqual(shiftStart(at(8, 23, 30), "23:00", "06:00"), at(8, 23));
  assert.deepEqual(shiftStart(at(9, 5, 59), "23:00", "06:00"), at(8, 23));
  assert.equal(shiftStart(at(9, 6), "23:00", "06:00"), null);
});

test("a shift with no length never starts", () => {
  assert.equal(shiftStart(at(8, 3), "03:00", "03:00"), null);
});

test("quota under even use by the reserve can be spent", () => {
  // Half the week gone, 20% used: 30 points spare.
  assert.deepEqual(budget("claude", account(weekly(20, 84)), 20, now), {
    provider: "claude",
    ok: true,
    problem: null,
    limits: [{ label: "Weekly", used: 20, even: 50, ok: true }],
  });
});

test("quota too close to even use is left alone", () => {
  assert.equal(budget("claude", account(weekly(35, 84)), 20, now).ok, false);
  assert.equal(budget("claude", account(weekly(70, 84)), 20, now).ok, false);
});

test("one tight limit holds the whole account", () => {
  const session = {
    label: "5 hour",
    usedPct: 90,
    durationSeconds: 5 * HOUR,
    resetsAt: new Date(now + HOUR * 1000).toISOString(),
  };
  const result = budget("claude", account(weekly(10, 84), session), 20, now);
  assert.equal(result.ok, false);
  assert.deepEqual(result.limits.map((limit) => limit.ok), [true, false]);
});

test("a limit without a reset time counts what is left", () => {
  const idle = budget("claude", account({ label: "5 hour", remainingPct: 100 }), 20, now);
  assert.deepEqual(idle.limits, [{ label: "5 hour", used: 0, even: null, ok: true }]);
  assert.equal(budget("claude", account({ label: "5 hour", usedPct: 85 }), 20, now).ok, false);
});

test("a spent limit is never spare, even with no reserve", () => {
  assert.equal(budget("claude", account({ label: "Monthly", usedPct: 100 }), 0, now).ok, false);
  assert.equal(budget("claude", account(weekly(100, 0)), 0, now).ok, false);
});

test("an account with nothing to reset is never spent", () => {
  assert.equal(budget("codex", account(), 0, now).problem, "No limit that resets");
  assert.equal(budget("codex", undefined, 0, now).problem, "No usage report");
  const broken = { providerId: "codex", status: "error", error: "Login expired", windows: [] };
  assert.deepEqual(budget("codex", broken, 0, now), {
    provider: "codex",
    ok: false,
    problem: "Login expired",
    limits: [],
  });
});

test("the chore that has waited longest goes first", () => {
  const chores = [chore("a"), chore("b"), chore("c"), chore("off", false)];
  const lastRun = new Map([
    ["a", "2026-12-07T01:00:00.000Z"],
    ["c", "2026-12-06T01:00:00.000Z"],
  ]);
  assert.deepEqual(queue(chores, lastRun).map((entry) => entry.id), ["b", "c", "a"]);
});

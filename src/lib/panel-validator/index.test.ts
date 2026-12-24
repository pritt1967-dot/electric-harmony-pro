import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalize, validatePanel } from "./index";

describe("Panel validator: read-only integration contract", () => {
  it("normalizes the active designer payload without changing it", () => {
    const payload = {
      input: { phases: "3", grounding: "TN-C-S", main_breaker_a: 40, input_cable: "ВВГнг-LS 5×10" },
      design: {
        summary: { supply: "400 В", grounding: "TN-C-S", main_breaker: "C40 3P", enclosure_modules: 48, used_modules: 12, reserve_modules: 36 },
        lines: [{ mark: "QF1", name: "Освещение", current_a: 4, breaker: "C10 1P", phase: "L1", cable: "ВВГнг-LS 3×1.5", modules: 1 }],
        rcd_groups: [], rails: [{ items: [{ mark: "QF1", label: "Автомат освещения", modules: 1 }] }], spec: [],
        pen: { split_point: "ВРУ", pen_bus: "PEN", pe_bus: "PE", n_bus: "N", jumper: "Перемычка" },
        buses: { pe: true, n: ["N1"] },
      },
    };
    const before = structuredClone(payload);
    const normalized = normalize(payload);
    assert.equal(normalized.phases, 3);
    assert.equal(normalized.mainRating, 40);
    assert.equal(normalized.lines[0]?.mark, "QF1");
    assert.deepEqual(payload, before);
  });

  it("reports missing evidence as INSUFFICIENT_DATA, never as OK", () => {
    const result = validatePanel({
      input: { phases: "3", grounding: "TN-C-S", main_breaker_a: 40 },
      design: {
        summary: { supply: "400 В", grounding: "TN-C-S", main_breaker: "C40 3P", enclosure_modules: 48, used_modules: 1, reserve_modules: 47 },
        lines: [{ mark: "QF1", name: "Розетки", current_a: 10, breaker: "C16 1P", phase: "L1", cable: "", modules: 1 }],
        rcd_groups: [], rails: [{ items: [{ mark: "QF1", label: "Автомат", modules: 1 }] }], spec: [],
      },
    });
    assert.ok(result.checks.some(check => check.status === "INSUFFICIENT_DATA"));
    assert.notEqual(result.status, "OK");
    assert.ok(result.missing_data.length > 0);
  });

  it("does not treat PEN text labels as proof of TN-C-S topology", () => {
    const result = validatePanel({
      input: { phases: "3", grounding: "TN-C-S", main_breaker_a: 40 },
      design: {
        summary: { supply: "400 В", grounding: "TN-C-S", main_breaker: "C40 3P", enclosure_modules: 48, used_modules: 1, reserve_modules: 47 },
        pen: { split_point: "ВРУ", pen_bus: "PEN", pe_bus: "PE", n_bus: "N", jumper: "Перемычка PE–N" },
        buses: { pe: true, n: ["N1"] },
        lines: [{ mark: "QF1", name: "Розетки", current_a: 10, breaker: "C16 1P", phase: "L1", cable: "ВВГнг-LS 3×2.5", modules: 1 }],
        rcd_groups: [], rails: [{ items: [{ mark: "QF1", label: "Автомат", modules: 1 }] }], spec: [],
      },
    });
    const penCheck = result.checks.find(check => check.title === "Система заземления / PEN");
    assert.equal(penCheck?.status, "INSUFFICIENT_DATA");
    assert.ok(result.missing_data.some(item => item.includes("структурная схема")));
  });

  it("parses textual PE bus absence as false instead of truthy", () => {
    const normalized = normalize({ design: { buses: { pe: "false", n: [] } } });
    assert.equal(normalized.peBusPresent, false);
  });

  it("does not mark PE topology OK from a boolean presence flag", () => {
    const result = validatePanel({ design: { summary: { grounding: "TN-S" }, buses: { pe: true, n: ["N1"] }, lines: [], rcd_groups: [], rails: [], spec: [] } });
    const check = result.checks.find(item => item.title === "PE-шина");
    assert.equal(check?.status, "INSUFFICIENT_DATA");
  });

  it("does not mark N connections OK from a bus list without per-group mapping", () => {
    const result = validatePanel({
      design: {
        summary: { grounding: "TN-S" },
        buses: { pe: true, n: ["N1", "N2"] },
        lines: [{ mark: "QF2", name: "Розетки", current_a: 10, breaker: "C16 1P", phase: "L1", cable: "ВВГнг-LS 3×2.5", modules: 1 }],
        rcd_groups: [{ mark: "QD1", rating: "40А", type: "A", leakage: "30 мА", lines: ["QF2"] }],
        rails: [], spec: [],
      },
    });
    const check = result.checks.find(item => item.title === "N-шины и принадлежность линий");
    assert.equal(check?.status, "INSUFFICIENT_DATA");
  });

  it("detects conflicting N bus assignments as ERROR", () => {
    const result = validatePanel({
      design: {
        summary: { grounding: "TN-S" },
        buses: { pe: true, n: ["N1", "N2"] },
        lines: [{ mark: "QF2", name: "Розетки", current_a: 10, breaker: "C16 1P", phase: "L1", cable: "ВВГнг-LS 3×2.5", modules: 1, n_bus: "N2" }],
        rcd_groups: [{ mark: "QD1", rating: "40А", type: "A", leakage: "30 мА", lines: ["QF2"], n_bus: "N1" }],
        rails: [], spec: [],
      },
    });
    const check = result.checks.find(item => item.title === "N-шины и принадлежность линий");
    assert.equal(check?.status, "ERROR");
  });

  it("returns structured checks and does not mutate the supplied project", () => {
    const payload = { input: { phases: "1" }, design: { summary: {}, lines: [], rcd_groups: [], rails: [], spec: [] } };
    const before = structuredClone(payload);
    const result = validatePanel(payload);
    assert.deepEqual(payload, before);
    assert.ok(["OK", "WARNING", "ERROR", "INSUFFICIENT_DATA"].includes(result.status));
    assert.ok(Array.isArray(result.checks));
    assert.ok(typeof result.summary === "string");
  });
  it("keeps missing N-bus assignments visible alongside a confirmed conflict", () => {
    const result = validatePanel({
      design: {
        summary: { grounding: "TN-S" },
        buses: { pe: true, n: ["N1", "N2"] },
        lines: [
          { mark: "QF1", name: "Розетки", breaker: "C16 1P", n_bus: "N2" },
          { mark: "QF2", name: "Освещение", breaker: "C10 1P" },
        ],
        rcd_groups: [{ mark: "QD1", rating: "40А", type: "A", leakage: "30 мА", lines: ["QF1", "QF2"], n_bus: "N1" }],
        rails: [], spec: [],
      },
    });
    const check = result.checks.find(item => item.title === "N-шины и принадлежность линий");
    assert.equal(check?.status, "ERROR");
    assert.ok(result.missing_data.some(item => item.includes("Линия QF2")));
  });

  it("does not report a confirmed PE bus absence as missing input data", () => {
    const result = validatePanel({
      design: { summary: { grounding: "TN-S" }, buses: { pe: false, n: ["N1"] }, lines: [], rcd_groups: [], rails: [], spec: [] },
    });
    const check = result.checks.find(item => item.title === "PE-шина");
    assert.equal(check?.status, "ERROR");
    assert.ok(!result.missing_data.some(item => item.includes("PE-шину")));
  });

});

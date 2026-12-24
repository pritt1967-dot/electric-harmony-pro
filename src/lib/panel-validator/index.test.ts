import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalize, validatePanel } from "./index";
import { createPanelTopologyDraft, validatePanelTopology, type PanelTopology } from "../panel-topology";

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


describe("Panel structural topology", () => {
  const validTopology = (): PanelTopology => ({
    version: 1,
    system: "TN-C-S",
    sourceNodeId: "source",
    mainBreakerNodeId: "main-breaker",
    penSplitNodeId: "split",
    peBusNodeId: "pe-bus",
    nBusNodeIds: ["n-bus"],
    nodes: [
      { id: "source", kind: "source", label: "Ввод" },
      { id: "main-breaker", kind: "breaker", label: "Вводной автомат QF1", mark: "QF1", poles: 3 },
      { id: "split", kind: "pen-split", label: "Точка разделения PEN" },
      { id: "pe-bus", kind: "pe-bus", label: "PE" },
      { id: "n-bus", kind: "n-bus", label: "N после QD1" },
      { id: "rcd", kind: "rcd", label: "УЗО QD1", mark: "QD1", poles: 2 },
      { id: "breaker", kind: "breaker", label: "Автомат QF2", mark: "QF2", poles: 2 },
      { id: "load-l", kind: "terminal", label: "Фаза нагрузки", terminal: "phase" },
      { id: "load-n", kind: "terminal", label: "Ноль нагрузки", terminal: "neutral" },
      { id: "load-pe", kind: "terminal", label: "Защитный контакт", terminal: "protective" },
    ],
    connections: [
      { id: "pen-in", from: "source", to: "split", conductor: "PEN" },
      { id: "l-in", from: "source", to: "main-breaker", conductor: "L1" },
      { id: "l-main-rcd", from: "main-breaker", to: "rcd", conductor: "L1" },
      { id: "l-rcd-breaker", from: "rcd", to: "breaker", conductor: "L1" },
      { id: "l-out", from: "breaker", to: "load-l", conductor: "L1" },
      { id: "n-in", from: "split", to: "rcd", conductor: "N" },
      { id: "n-rcd-bus", from: "rcd", to: "n-bus", conductor: "N" },
      { id: "n-out", from: "n-bus", to: "breaker", conductor: "N" },
      { id: "n-breaker-out", from: "breaker", to: "load-n", conductor: "N" },
      { id: "pe-split", from: "split", to: "pe-bus", conductor: "PE" },
      { id: "pe-out", from: "pe-bus", to: "load-pe", conductor: "PE" },
    ],
    circuits: [{
      lineMark: "QF2",
      phase: "L1",
      phaseTerminalId: "load-l",
      neutralTerminalId: "load-n",
      protectiveTerminalId: "load-pe",
      breakerMark: "QF2",
      rcdMarks: ["QD1"],
      neutralBusId: "n-bus",
      protectiveBusId: "pe-bus",
    }],
  });

  it("accepts a coherent TN-C-S graph but keeps field inspection/measurements outstanding", () => {
    const result = validatePanelTopology(validTopology(), ["QF2"]);
    assert.equal(result.checks.some((check) => check.status === "ERROR"), false);
    assert.ok(result.checks.some((check) => check.status === "INSUFFICIENT_DATA"));
    assert.ok(result.missing.some((item) => item.includes("измерения")));
  });

  it("rejects a downstream PEN conductor", () => {
    const topology = validTopology();
    topology.connections.push({ id: "pen-after-split", from: "split", to: "pe-bus", conductor: "PEN" });
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Разделение PEN"));
  });

  it("rejects an N–PE bond after the split", () => {
    const topology = validTopology();
    topology.connections.push({ id: "bad-bond", from: "n-bus", to: "pe-bus", conductor: "N" });
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Разделение N и PE"));
  });

  it("rejects PE routed through an RCD", () => {
    const topology = validTopology();
    topology.connections = topology.connections.filter((edge) => edge.id !== "pe-out");
    topology.connections.push({ id: "pe-through-rcd", from: "pe-bus", to: "rcd", conductor: "PE" });
    topology.connections.push({ id: "pe-to-load", from: "rcd", to: "load-pe", conductor: "PE" });
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title.includes("PE через УЗО")));
  });

  it("rejects a neutral path that bypasses the assigned RCD", () => {
    const topology = validTopology();
    topology.connections = topology.connections.filter((edge) => edge.id !== "n-in" && edge.id !== "n-rcd-bus");
    topology.connections.push({ id: "n-bypass", from: "split", to: "n-bus", conductor: "N" });
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Линия QF2: обход N через УЗО"));
  });

  it("reports lines that have no explicit circuit mapping", () => {
    const topology = validTopology();
    topology.circuits = [];
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.title === "Линия QF2: структурная цепь" && check.status === "INSUFFICIENT_DATA"));
  });

  it("does not accept an unrelated protective bus as the project's PE bus", () => {
    const topology = validTopology();
    topology.circuits[0]!.protectiveBusId = "other-bus";
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.status === "INSUFFICIENT_DATA" && check.title.includes("PE")));
  });
});


describe("Panel structural topology edge cases", () => {
  const validTopology = (): PanelTopology => ({
    version: 1,
    system: "TN-C-S",
    sourceNodeId: "source",
    mainBreakerNodeId: "main-breaker",
    penSplitNodeId: "split",
    peBusNodeId: "pe-bus",
    nBusNodeIds: ["n-bus"],
    nodes: [
      { id: "source", kind: "source", label: "Ввод" },
      { id: "main-breaker", kind: "breaker", label: "Вводной автомат QF1", mark: "QF1", poles: 3 },
      { id: "split", kind: "pen-split", label: "Точка разделения PEN" },
      { id: "pe-bus", kind: "pe-bus", label: "PE" },
      { id: "n-bus", kind: "n-bus", label: "N после QD1" },
      { id: "rcd", kind: "rcd", label: "УЗО QD1", mark: "QD1", poles: 2 },
      { id: "breaker", kind: "breaker", label: "Автомат QF2", mark: "QF2", poles: 2 },
      { id: "load-l", kind: "terminal", label: "Фаза нагрузки", terminal: "phase" },
      { id: "load-n", kind: "terminal", label: "Ноль нагрузки", terminal: "neutral" },
      { id: "load-pe", kind: "terminal", label: "Защитный контакт", terminal: "protective" },
    ],
    connections: [
      { id: "pen-in", from: "source", to: "split", conductor: "PEN" },
      { id: "l-in", from: "source", to: "main-breaker", conductor: "L1" },
      { id: "l-main-rcd", from: "main-breaker", to: "rcd", conductor: "L1" },
      { id: "l-rcd-breaker", from: "rcd", to: "breaker", conductor: "L1" },
      { id: "l-out", from: "breaker", to: "load-l", conductor: "L1" },
      { id: "n-in", from: "split", to: "rcd", conductor: "N" },
      { id: "n-rcd-bus", from: "rcd", to: "n-bus", conductor: "N" },
      { id: "n-out", from: "n-bus", to: "breaker", conductor: "N" },
      { id: "n-breaker-out", from: "breaker", to: "load-n", conductor: "N" },
      { id: "pe-split", from: "split", to: "pe-bus", conductor: "PE" },
      { id: "pe-out", from: "pe-bus", to: "load-pe", conductor: "PE" },
    ],
    circuits: [{
      lineMark: "QF2",
      phase: "L1",
      phaseTerminalId: "load-l",
      neutralTerminalId: "load-n",
      protectiveTerminalId: "load-pe",
      breakerMark: "QF2",
      rcdMarks: ["QD1"],
      neutralBusId: "n-bus",
      protectiveBusId: "pe-bus",
    }],
  });

it("detects a parallel phase path that bypasses the assigned breaker", () => {
    const topology = validTopology();
    topology.connections.push({ id: "l-bypass", from: "source", to: "load-l", conductor: "L1" });
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Линия QF2: обход автомата"));
  });

  it("detects a parallel neutral path that bypasses the assigned RCD", () => {
    const topology = validTopology();
    topology.connections.push({ id: "n-parallel-bypass", from: "split", to: "n-bus", conductor: "N" });
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Линия QF2: обход N через УЗО"));
  });

  it("rejects a project topology that contradicts the selected grounding system", () => {
    const result = validatePanelTopology(validTopology(), ["QF2"], "TN-S");
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Система заземления"));
  });

  it("does not allow independent RCD groups to share a downstream N bus", () => {
    const topology = validTopology();
    topology.nodes.push({ id: "rcd-2", kind: "rcd", label: "УЗО QD2", mark: "QD2", poles: 2 });
    topology.circuits.push({
      ...topology.circuits[0]!,
      lineMark: "QF3",
      phaseTerminalId: "load-l",
      neutralTerminalId: "load-n",
      protectiveTerminalId: "load-pe",
      breakerMark: "QF2",
      rcdMarks: ["QD2"],
      neutralBusId: "n-bus",
    });
    const result = validatePanelTopology(topology, ["QF2", "QF3"]);
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Изоляция N-шин УЗО"));
  });

  it("creates a node-only draft and never invents electrical connections", () => {
    const draft = createPanelTopologyDraft({
      lines: [{ mark: "QF2", name: "Розетки", phase: "L1" }, { mark: "QF3", name: "Освещение", phase: "L2" }],
      rcd_groups: [{ mark: "QD1", lines: ["QF2"], rating: "40А 2P" }],
    }, "TN-C-S");
    assert.equal(draft.system, "TN-C-S");
    assert.equal(draft.connections.length, 0);
    assert.ok(draft.nodes.some((node) => node.kind === "pen-split"));
    assert.equal(draft.circuits[0]?.rcdMarks[0], "QD1");
    assert.ok(draft.nBusNodeIds.includes("N0"));
    assert.equal(draft.circuits.find((circuit) => circuit.lineMark === "QF3")?.neutralBusId, "N0");
  });
});




describe("Panel structural topology advanced cases", () => {
  const validTopology = (): PanelTopology => ({
    version: 1,
    system: "TN-C-S",
    sourceNodeId: "source",
    mainBreakerNodeId: "main-breaker",
    penSplitNodeId: "split",
    peBusNodeId: "pe-bus",
    nBusNodeIds: ["n-bus"],
    nodes: [
      { id: "source", kind: "source", label: "Ввод" },
      { id: "main-breaker", kind: "breaker", label: "Вводной автомат QF1", mark: "QF1", poles: 3 },
      { id: "split", kind: "pen-split", label: "Точка разделения PEN" },
      { id: "pe-bus", kind: "pe-bus", label: "PE" },
      { id: "n-bus", kind: "n-bus", label: "N после QD1" },
      { id: "rcd", kind: "rcd", label: "УЗО QD1", mark: "QD1", poles: 2 },
      { id: "breaker", kind: "breaker", label: "Автомат QF2", mark: "QF2", poles: 2 },
      { id: "load-l", kind: "terminal", label: "Фаза нагрузки", terminal: "phase" },
      { id: "load-n", kind: "terminal", label: "Ноль нагрузки", terminal: "neutral" },
      { id: "load-pe", kind: "terminal", label: "Защитный контакт", terminal: "protective" },
    ],
    connections: [
      { id: "pen-in", from: "source", to: "split", conductor: "PEN" },
      { id: "l-in", from: "source", to: "main-breaker", conductor: "L1" },
      { id: "l-main-rcd", from: "main-breaker", to: "rcd", conductor: "L1" },
      { id: "l-rcd-breaker", from: "rcd", to: "breaker", conductor: "L1" },
      { id: "l-out", from: "breaker", to: "load-l", conductor: "L1" },
      { id: "n-in", from: "split", to: "rcd", conductor: "N" },
      { id: "n-rcd-bus", from: "rcd", to: "n-bus", conductor: "N" },
      { id: "n-out", from: "n-bus", to: "breaker", conductor: "N" },
      { id: "n-breaker-out", from: "breaker", to: "load-n", conductor: "N" },
      { id: "pe-split", from: "split", to: "pe-bus", conductor: "PE" },
      { id: "pe-out", from: "pe-bus", to: "load-pe", conductor: "PE" },
    ],
    circuits: [{
      lineMark: "QF2",
      phase: "L1",
      phaseTerminalId: "load-l",
      neutralTerminalId: "load-n",
      protectiveTerminalId: "load-pe",
      breakerMark: "QF2",
      rcdMarks: ["QD1"],
      neutralBusId: "n-bus",
      protectiveBusId: "pe-bus",
    }],
  });

it("keeps TN-C explicitly unsupported instead of reporting it as compliant", () => {
    const result = validatePanelTopology({
      version: 1,
      system: "TN-C",
      sourceNodeId: "SRC",
      peBusNodeId: "PE",
      nBusNodeIds: [],
      nodes: [{ id: "SRC", kind: "source", label: "Ввод" }, { id: "PE", kind: "pe-bus", label: "PE" }],
      connections: [],
      circuits: [],
    });
    assert.ok(result.checks.some((check) => check.status === "INSUFFICIENT_DATA" && check.title === "Система TN-C"));
  });

  it("rejects malformed graph entries without throwing", () => {
    const result = validatePanelTopology({
      version: 1,
      system: "TN-C-S",
      sourceNodeId: "SRC",
      peBusNodeId: "PE",
      nBusNodeIds: [],
      nodes: [null],
      connections: [],
      circuits: [],
    });
    assert.ok(result.checks.some((check) => check.status === "INSUFFICIENT_DATA"));
  });


  it("supports a fire RCD upstream of a group RCD on both phase and neutral", () => {
    const topology = validTopology();
    topology.nodes.push(
      { id: "rcd-fire", kind: "rcd", label: "Противопожарное УЗО QD0", mark: "QD0", poles: 4 },
      { id: "n-fire", kind: "n-bus", label: "N после QD0" },
    );
    topology.connections = topology.connections.map((edge) => {
      if (edge.id === "l-main-rcd") return { ...edge, to: "rcd-fire" };
      if (edge.id === "n-in") return { ...edge, to: "rcd-fire" };
      if (edge.id === "n-rcd-bus") return { ...edge, from: "rcd", to: "n-bus" };
      return edge;
    });
    topology.connections.push(
      { id: "l-fire-group", from: "rcd-fire", to: "rcd", conductor: "L1" },
      { id: "n-fire-group", from: "rcd-fire", to: "rcd", conductor: "N" },
    );
    topology.circuits[0]!.rcdMarks = ["QD0", "QD1"];
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.equal(result.checks.some((check) => check.status === "ERROR"), false);
  });


  it("rejects a cascade whose declared RCD order differs from the actual conductor path", () => {
    const topology = validTopology();
    topology.nodes.push(
      { id: "rcd-fire", kind: "rcd", label: "Противопожарное УЗО QD0", mark: "QD0", poles: 4 },
    );
    topology.connections = topology.connections.map((edge) => {
      if (edge.id === "l-rcd-breaker" || edge.id === "n-rcd-bus") return { ...edge, from: "rcd-fire" };
      return edge;
    });
    topology.connections.push(
      { id: "l-reversed", from: "rcd", to: "rcd-fire", conductor: "L1" },
      { id: "n-reversed", from: "rcd", to: "rcd-fire", conductor: "N" },
    );
    topology.circuits[0]!.rcdMarks = ["QD0", "QD1"];
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Линия QF2: цепь УЗО"));
  });


  it("requires N to pass through a 4P main breaker when it is modelled as switched", () => {
    const topology = validTopology();
    const mainBreaker = topology.nodes.find((node) => node.id === "main-breaker")!;
    mainBreaker.poles = 4;
    topology.connections = topology.connections.filter((edge) => edge.id !== "n-in");
    topology.connections.push(
      { id: "n-main-in", from: "split", to: "main-breaker", conductor: "N" },
      { id: "n-main-out", from: "main-breaker", to: "rcd", conductor: "N" },
    );
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.equal(result.checks.some((check) => check.status === "ERROR"), false);
  });

  it("rejects N routed through a 3P main breaker", () => {
    const topology = validTopology();
    topology.connections.push(
      { id: "n-main-in", from: "split", to: "main-breaker", conductor: "N" },
      { id: "n-main-out", from: "main-breaker", to: "rcd", conductor: "N" },
    );
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Линия QF2: N через вводной автомат"));
  });


  it("rejects a line whose actual N path traverses an RCD omitted from its mapping", () => {
    const topology = validTopology();
    topology.circuits[0]!.rcdMarks = [];
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Линия QF2: неучтённое УЗО"));
  });

  it("compares topology with the current input grounding choice, not a stale design summary", () => {
    const topology = validTopology();
    const result = validatePanel({
      input: { phases: "3", grounding: "TN-S" },
      design: { summary: { grounding: "TN-C-S" }, topology },
    });
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Система заземления"));
  });

  it("does not flag PEN itself as an error for an explicitly unsupported TN-C model", () => {
    const result = validatePanelTopology({
      version: 1,
      system: "TN-C",
      sourceNodeId: "SRC",
      peBusNodeId: "PE",
      nBusNodeIds: [],
      nodes: [
        { id: "SRC", kind: "source", label: "Ввод" },
        { id: "PE", kind: "pe-bus", label: "PE" },
        { id: "PEN-LOAD", kind: "terminal", label: "PEN к нагрузке", terminal: "protective" },
      ],
      connections: [{ id: "pen", from: "SRC", to: "PEN-LOAD", conductor: "PEN" }],
      circuits: [],
    });
    assert.equal(result.checks.some((check) => check.status === "ERROR"), false);
    assert.ok(result.checks.some((check) => check.status === "INSUFFICIENT_DATA" && check.title === "Система TN-C"));
  });


  it("does not claim to validate a 3P line with the single-phase topology model", () => {
    const result = validatePanelTopology(validTopology(), [{ mark: "QF2", poles: 3 }]);
    assert.ok(result.checks.some((check) => check.status === "INSUFFICIENT_DATA" && check.title === "Линия QF2: многофазная цепь"));
  });

it("rejects a parallel N path bypassing a 4P main breaker", () => {
    const topology = validTopology();
    topology.nodes.find((node) => node.id === "main-breaker")!.poles = 4;
    topology.connections = topology.connections.filter((edge) => edge.id !== "n-in");
    topology.connections.push(
      { id: "n-main-in", from: "split", to: "main-breaker", conductor: "N" },
      { id: "n-main-out", from: "main-breaker", to: "rcd", conductor: "N" },
      { id: "n-bypass-main", from: "split", to: "rcd", conductor: "N" },
    );
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Линия QF2: обход N вводного автомата"));
  });



  it("rejects a parallel N path bypassing a 2P group breaker", () => {
    const topology = validTopology();
    topology.connections.push({ id: "n-bypass-group", from: "n-bus", to: "load-n", conductor: "N" });
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Линия QF2: обход N группового автомата"));
  });

  it("rejects N routed through a 1P group breaker", () => {
    const topology = validTopology();
    topology.nodes.find((node) => node.id === "breaker")!.poles = 1;
    const result = validatePanelTopology(topology, ["QF2"]);
    assert.ok(result.checks.some((check) => check.status === "ERROR" && check.title === "Линия QF2: N через групповой автомат"));
  });

});



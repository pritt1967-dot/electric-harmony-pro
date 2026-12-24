/**
 * Структурная модель электрических соединений щита.
 *
 * Узлы — электрические точки/клеммы, связи направлены от источника к нагрузке.
 * PE- и N-клеммы нагрузки должны быть отдельными узлами: объединение их в один
 * узел моделирует недопустимое соединение N–PE.
 *
 * Модель хранится внутри JSON проекта (panel_designs.design), без миграций БД.
 */
export type PanelConductor = "L1" | "L2" | "L3" | "PEN" | "PE" | "N";
export type PanelTopologySystem = "TN-C-S" | "TN-S" | "TN-C" | "TT";
export type PanelTopologyNodeKind =
  | "source"
  | "pen-split"
  | "pe-bus"
  | "n-bus"
  | "rcd"
  | "breaker"
  | "terminal"
  | "earth"
  | "bonding"
  | "enclosure";

export type PanelTopologyNode = {
  id: string;
  kind: PanelTopologyNodeKind;
  label: string;
  /** Маркировка аппарата, например QD1 или QF2. */
  mark?: string;
  /** Роль отдельной клеммы нагрузки. */
  terminal?: "phase" | "neutral" | "protective";
  /** Полюсность УЗО/дифзащиты, если узел — RCD. */
  poles?: 1 | 2 | 3 | 4;
};

export type PanelTopologyConnection = {
  id: string;
  from: string;
  to: string;
  conductor: PanelConductor;
};

export type PanelTopologyCircuit = {
  lineMark: string;
  phase: "L1" | "L2" | "L3" | "";
  phaseTerminalId: string;
  neutralTerminalId: string;
  protectiveTerminalId: string;
  breakerMark: string;
  /** Марки групповых/вышестоящих УЗО в порядке от ввода к нагрузке. */
  rcdMarks: string[];
  /** N-шина после группового УЗО; при отсутствии УЗО — соответствующая N-шина. */
  neutralBusId: string;
  protectiveBusId: string;
};

export type PanelTopology = {
  version: 1;
  system: PanelTopologySystem;
  sourceNodeId: string;
  /** Вводной автомат QF1; фазные цепи должны проходить через него. */
  mainBreakerNodeId?: string | null;
  /** Обязательно для TN-C-S; точка единственного разделения PEN. */
  penSplitNodeId?: string | null;
  peBusNodeId: string;
  nBusNodeIds: string[];
  nodes: PanelTopologyNode[];
  connections: PanelTopologyConnection[];
  circuits: PanelTopologyCircuit[];
};

export type TopologyIssue = {
  title: string;
  status: "ERROR" | "INSUFFICIENT_DATA";
  detail: string;
};

export type TopologyValidation = {
  checks: TopologyIssue[];
  missing: string[];
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown) => typeof value === "string" ? value.trim() : "";

function parseTopology(value: unknown): PanelTopology | null {
  if (!isObject(value) || value["version"] !== 1) return null;
  const nodes = value["nodes"];
  const connections = value["connections"];
  const circuits = value["circuits"];
  const systems = ["TN-C-S", "TN-S", "TN-C", "TT"];
  const kinds = ["source", "pen-split", "pe-bus", "n-bus", "rcd", "breaker", "terminal", "earth", "bonding", "enclosure"];
  const conductors = ["L1", "L2", "L3", "PEN", "PE", "N"];
  if (!systems.includes(String(value["system"]))) return null;
  if (!Array.isArray(nodes) || !Array.isArray(connections) || !Array.isArray(circuits) || !Array.isArray(value["nBusNodeIds"])) return null;
  if (nodes.length > 500 || connections.length > 2000 || circuits.length > 300) return null;
  if (typeof value["sourceNodeId"] !== "string" || typeof value["peBusNodeId"] !== "string") return null;
  if (value["mainBreakerNodeId"] != null && typeof value["mainBreakerNodeId"] !== "string") return null;
  if (!value["nBusNodeIds"].every((id) => typeof id === "string")) return null;
  if (value["penSplitNodeId"] != null && typeof value["penSplitNodeId"] !== "string") return null;
  if (!nodes.every((node) =>
    isObject(node) &&
    typeof node["id"] === "string" &&
    typeof node["label"] === "string" &&
    kinds.includes(String(node["kind"])) &&
    (node["mark"] == null || typeof node["mark"] === "string") &&
    (node["terminal"] == null || ["phase", "neutral", "protective"].includes(String(node["terminal"]))) &&
    (node["poles"] == null || [1, 2, 3, 4].includes(Number(node["poles"])))
  )) return null;
  if (!connections.every((edge) =>
    isObject(edge) &&
    typeof edge["id"] === "string" &&
    typeof edge["from"] === "string" &&
    typeof edge["to"] === "string" &&
    conductors.includes(String(edge["conductor"]))
  )) return null;
  if (!circuits.every((circuit) =>
    isObject(circuit) &&
    typeof circuit["lineMark"] === "string" &&
    ["", "L1", "L2", "L3"].includes(String(circuit["phase"])) &&
    typeof circuit["phaseTerminalId"] === "string" &&
    typeof circuit["neutralTerminalId"] === "string" &&
    typeof circuit["protectiveTerminalId"] === "string" &&
    typeof circuit["breakerMark"] === "string" &&
    Array.isArray(circuit["rcdMarks"]) && circuit["rcdMarks"].every((mark) => typeof mark === "string") &&
    typeof circuit["neutralBusId"] === "string" &&
    typeof circuit["protectiveBusId"] === "string"
  )) return null;
  return value as unknown as PanelTopology;
}

function pathExists(
  connections: PanelTopologyConnection[],
  start: string,
  end: string,
  conductor: PanelConductor,
): string[] | null {
  if (!start || !end) return null;
  if (start === end) return [start];
  const next = new Map<string, string[]>();
  for (const edge of connections) {
    if (edge.conductor !== conductor) continue;
    next.set(edge.from, [...(next.get(edge.from) ?? []), edge.to]);
  }
  const queue: string[][] = [[start]];
  const visited = new Set([start]);
  while (queue.length) {
    const path = queue.shift()!;
    const current = path[path.length - 1]!;
    for (const target of next.get(current) ?? []) {
      if (visited.has(target)) continue;
      const candidate = [...path, target];
      if (target === end) return candidate;
      visited.add(target);
      queue.push(candidate);
    }
  }
  return null;
}

function pathExistsInOrder(
  connections: PanelTopologyConnection[],
  start: string,
  end: string,
  conductor: PanelConductor,
  orderedRequired: string[],
  required: string[],
): string[] | null {
  if (!start || !end) return null;
  const sequence = orderedRequired.filter(Boolean);
  const requiredIds = [...new Set(required.filter(Boolean))];
  const targetMask = (1 << requiredIds.length) - 1;
  const initialMask = requiredIds.reduce((mask, id, index) => mask | (id === start ? 1 << index : 0), 0);
  const initialSequenceIndex = sequence[0] === start ? 1 : 0;
  const queue: { id: string; path: string[]; mask: number; sequenceIndex: number }[] = [
    { id: start, path: [start], mask: initialMask, sequenceIndex: initialSequenceIndex },
  ];
  const visited = new Set([`${start}:${initialMask}:${initialSequenceIndex}`]);
  const next = new Map<string, string[]>();
  for (const edge of connections) {
    if (edge.conductor === conductor) next.set(edge.from, [...(next.get(edge.from) ?? []), edge.to]);
  }
  while (queue.length) {
    const current = queue.shift()!;
    if (current.id === end && current.mask === targetMask && current.sequenceIndex === sequence.length) return current.path;
    for (const target of next.get(current.id) ?? []) {
      const maskIndex = requiredIds.indexOf(target);
      const mask = maskIndex >= 0 ? current.mask | (1 << maskIndex) : current.mask;
      const sequenceIndex = sequence[current.sequenceIndex] === target ? current.sequenceIndex + 1 : current.sequenceIndex;
      const key = `${target}:${mask}:${sequenceIndex}`;
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push({ id: target, path: [...current.path, target], mask, sequenceIndex });
    }
  }
  return null;
}


function pathExistsAvoiding(
  connections: PanelTopologyConnection[],
  start: string,
  end: string,
  conductor: PanelConductor,
  forbidden: Set<string>,
): string[] | null {
  if (!start || !end || forbidden.has(start) || forbidden.has(end)) return null;
  const next = new Map<string, string[]>();
  for (const edge of connections) {
    if (edge.conductor === conductor && !forbidden.has(edge.from) && !forbidden.has(edge.to)) {
      next.set(edge.from, [...(next.get(edge.from) ?? []), edge.to]);
    }
  }
  const queue: string[][] = [[start]];
  const visited = new Set([start]);
  while (queue.length) {
    const path = queue.shift()!;
    const current = path[path.length - 1]!;
    for (const target of next.get(current) ?? []) {
      if (visited.has(target)) continue;
      const candidate = [...path, target];
      if (target === end) return candidate;
      visited.add(target);
      queue.push(candidate);
    }
  }
  return null;
}

/** Проверяет фактические связи. Отсутствие модели не трактуется как соответствие. */
export function validatePanelTopology(
  raw: unknown,
  expectedLines: (string | { mark: string; poles?: number })[] = [],
  expectedSystem?: string,
): TopologyValidation {
  const topology = parseTopology(raw);
  if (!topology) {
    return {
      checks: [{
        title: "Структурная схема PEN / PE / N",
        status: "INSUFFICIENT_DATA",
        detail: "Структурная модель соединений не заполнена или имеет неподдерживаемую версию.",
      }],
      missing: ["Структурная модель: узлы, проводники, шины и цепи групповых линий"],
    };
  }

  const expectedLineMarks = expectedLines.map((line) => typeof line === "string" ? line : line.mark);
  const expectedLinePoles = new Map(
    expectedLines.flatMap((line) => typeof line === "string" || line.poles == null ? [] : [[line.mark, line.poles] as const]),
  );
  const issues: TopologyIssue[] = [];
  const expected = text(expectedSystem).toUpperCase().replace(/\s/g, "");
  if (expected && ["TN-C-S", "TN-S", "TN-C", "TT"].includes(expected) && expected !== topology.system) {
    issues.push({
      title: "Система заземления",
      status: "ERROR",
      detail: `В исходных данных выбрана система ${expected}, а в структурной модели указана ${topology.system}.`,
    });
  }
  const missing = new Set<string>();
  const addError = (title: string, detail: string) => issues.push({ title, status: "ERROR", detail });
  const addMissing = (title: string, detail: string, field: string) => {
    issues.push({ title, status: "INSUFFICIENT_DATA", detail });
    missing.add(field);
  };

  const nodeById = new Map<string, PanelTopologyNode>();
  const nodeMarks = new Map<string, PanelTopologyNode>();
  for (const node of topology.nodes) {
    if (!text(node.id)) {
      addError("Структурная схема", "Обнаружен узел без идентификатора.");
      continue;
    }
    if (nodeById.has(node.id)) addError("Структурная схема", `Повторяется ID узла «${node.id}».`);
    nodeById.set(node.id, node);
    if ((node.kind === "rcd" || node.kind === "breaker") && node.mark) {
      if (nodeMarks.has(`${node.kind}:${node.mark}`)) {
        addError("Структурная схема", `Повторяется маркировка ${node.mark} для типа ${node.kind}.`);
      }
      nodeMarks.set(`${node.kind}:${node.mark}`, node);
    }
  }

  const connectionIds = new Set<string>();
  for (const edge of topology.connections) {
    if (!text(edge.id) || connectionIds.has(edge.id)) addError("Структурные связи", `Пустой или повторный ID связи «${edge.id}».`);
    connectionIds.add(edge.id);
    if (!nodeById.has(edge.from) || !nodeById.has(edge.to)) {
      addError("Структурные связи", `Связь ${edge.id} ссылается на отсутствующий узел.`);
    }
    if (edge.from === edge.to) addError("Структурные связи", `Связь ${edge.id} замыкает узел на себя.`);
  }

  const source = nodeById.get(topology.sourceNodeId);
  const mainBreaker = topology.mainBreakerNodeId ? nodeById.get(topology.mainBreakerNodeId) : undefined;
  const peBus = nodeById.get(topology.peBusNodeId);
  if (!source || source.kind !== "source") addMissing("Ввод", "Не определён узел источника питания.", "Узел источника питания");
  if (!mainBreaker || mainBreaker.kind !== "breaker") addMissing("Вводной автомат QF1", "Не задан узел вводного автомата; фазные цепи не могут быть подтверждены.", "Вводной автомат QF1 в структурной схеме");
  else if (mainBreaker.poles == null) addMissing("Вводной автомат QF1: полюсность", "Не указана полюсность вводного автомата; нельзя определить, коммутируется ли N.", "Полюсность вводного автомата QF1");
  if (!peBus || peBus.kind !== "pe-bus") addMissing("PE-шина", "Не определена отдельная PE-шина.", "PE-шина и её узел");

  if (topology.system === "TN-S" && source && peBus && !pathExists(topology.connections, source.id, peBus.id, "PE")) {
    addMissing("PE-шина TN-S", "Не подтверждена отдельная PE-связь от источника до главной PE-шины.", "PE-связь от источника при TN-S");
  }
  if (topology.system === "TT" && peBus) {
    const earthNodes = topology.nodes.filter((node) => node.kind === "earth");
    if (!earthNodes.length) addMissing("Заземление TT", "Не задан узел собственного заземлителя системы TT.", "Узел заземляющего устройства TT");
    else if (!earthNodes.some((node) => pathExists(topology.connections, node.id, peBus.id, "PE") || pathExists(topology.connections, peBus.id, node.id, "PE"))) {
      addMissing("Заземление TT", "Не подтверждена PE-связь между заземляющим устройством и PE-шиной.", "Связь заземлителя TT с PE-шиной");
    }
  }

  const penSplits = topology.nodes.filter((node) => node.kind === "pen-split");
  if (topology.system === "TN-C-S") {
    if (penSplits.length !== 1 || !topology.penSplitNodeId || penSplits[0]?.id !== topology.penSplitNodeId) {
      addError("Разделение PEN", "Для TN-C-S должна быть задана ровно одна точка разделения PEN.");
    } else {
      const splitId = penSplits[0].id;
      const incomingPen = topology.connections.filter((edge) => edge.conductor === "PEN" && edge.to === splitId);
      if (incomingPen.length !== 1 || incomingPen[0]?.from !== topology.sourceNodeId) {
        addError("Разделение PEN", "До точки разделения должен идти один непрерывный PEN от источника; разрывать PEN коммутационным аппаратом нельзя.");
      }
      const anyOtherPen = topology.connections.filter((edge) => edge.conductor === "PEN" && !(edge.from === topology.sourceNodeId && edge.to === splitId));
      if (anyOtherPen.length) addError("Разделение PEN", "Обнаружен PEN за точкой разделения или дополнительная ветвь PEN. После разделения должны идти отдельные PE и N.");
      if (peBus && !pathExists(topology.connections, splitId, peBus.id, "PE")) {
        addMissing("PE-шина", "Нет подтверждённой PE-связи от точки разделения PEN до PE-шины.", "Связь PEN-разделения с PE-шиной");
      }
      if (!topology.nBusNodeIds.some((id) => nodeById.get(id)?.kind === "n-bus" && pathExists(topology.connections, splitId, id, "N"))) {
        addMissing("N-шины", "Нет подтверждённой N-связи от точки разделения PEN до N-шины.", "Связь PEN-разделения с N-шиной");
      }
    }
  } else if (topology.system === "TN-C") {
    if (penSplits.length || topology.penSplitNodeId) addError("Разделение PEN", "Для TN-C точка разделения PEN в этой модели не предусмотрена.");
    addMissing("Система TN-C", "Модель этапа 1 рассчитана на раздельные N и PE после точки разделения или на TN-S/TT. Непрерывная PEN-цепь до нагрузок TN-C пока не поддерживается.", "Отдельная модель TN-C с PEN до конечных цепей");
  } else {
    if (penSplits.length || topology.penSplitNodeId) addError("Разделение PEN", `Для системы ${topology.system} в модели не должна присутствовать точка разделения PEN.`);
    if (topology.connections.some((edge) => edge.conductor === "PEN")) {
      addError("Проводник PEN", `Для выбранной системы ${topology.system} обнаружен проводник PEN; проверьте исходную систему и схему питания.`);
    }
  }

  // Один физический узел не может одновременно объединять N и PE после разделения.
  const incident = new Map<string, Set<PanelConductor>>();
  for (const edge of topology.connections) {
    for (const id of [edge.from, edge.to]) {
      const conductors = incident.get(id) ?? new Set<PanelConductor>();
      conductors.add(edge.conductor);
      incident.set(id, conductors);
    }
  }
  for (const [id, conductors] of incident) {
    const node = nodeById.get(id);
    if (!node || node.kind === "pen-split" || node.kind === "source") continue;
    if (conductors.has("N") && conductors.has("PE")) {
      addError("Разделение N и PE", `Узел «${node.label || id}» одновременно соединяет N и PE. После точки разделения повторное объединение N–PE запрещено.`);
    }
  }

  // PE не подключается к клеммам УЗО, даже если эта ветвь не выбрана конкретной линией.
  for (const edge of topology.connections.filter((item) => item.conductor === "PE")) {
    for (const id of [edge.from, edge.to]) {
      if (nodeById.get(id)?.kind === "rcd") addError("PE через УЗО", `PE подключён к узлу УЗО ${nodeById.get(id)?.mark ?? id}; защитный проводник должен обходить УЗО.`);
    }
  }

  // PEN не должен проходить через УЗО, автомат или иной коммутационный узел.
  for (const edge of topology.connections.filter((item) => item.conductor === "PEN")) {
    for (const id of [edge.from, edge.to]) {
      const kind = nodeById.get(id)?.kind;
      if (kind === "rcd" || kind === "breaker") addError("Коммутация PEN", `PEN подключён к коммутационному аппарату (${nodeById.get(id)?.mark ?? id}). PEN нельзя разрывать.`);
    }
  }

  // PE должен обходить УЗО; N и фазные проводники групп проходят через назначенный аппарат.
  const seenLines = new Set<string>();
  for (const circuit of topology.circuits) {
    if (seenLines.has(circuit.lineMark)) addError("Групповые цепи", `Для линии ${circuit.lineMark} задано более одной структурной цепи.`);
    seenLines.add(circuit.lineMark);
    const breaker = nodeMarks.get(`breaker:${circuit.breakerMark}`);
    const expectedPoles = expectedLinePoles.get(circuit.lineMark);
    if (expectedPoles != null && expectedPoles > 2) {
      addMissing(`Линия ${circuit.lineMark}: многофазная цепь`, "Версия структурной модели 1 проверяет одну фазную жилу. Для линии с автоматом 3P/4P нужны отдельные пути L1, L2, L3 (и N для 4P); соответствие пока не подтверждается.", `Многофазная топология линии ${circuit.lineMark}`);
    }
    const rcdNodes = circuit.rcdMarks.map((mark) => nodeMarks.get(`rcd:${mark}`));
    const phasePath = circuit.phase
      ? pathExistsInOrder(topology.connections, topology.sourceNodeId, circuit.phaseTerminalId, circuit.phase, [mainBreaker?.id ?? "", ...rcdNodes.flatMap((node) => node ? [node.id] : [])], [breaker?.id ?? ""])
      : null;
    const neutralStart = topology.system === "TN-C-S" ? (topology.penSplitNodeId ?? "") : topology.sourceNodeId;
    const neutralSequence = [
      ...(mainBreaker && (mainBreaker.poles === 2 || mainBreaker.poles === 4) ? [mainBreaker.id] : []),
      ...rcdNodes.flatMap((node) => node ? [node.id] : []),
      circuit.neutralBusId,
      ...(breaker && (breaker.poles === 2 || breaker.poles === 4) ? [breaker.id] : []),
    ];
    const neutralPath = pathExistsInOrder(topology.connections, neutralStart, circuit.neutralTerminalId, "N", neutralSequence, []);
    const phaseTerminal = nodeById.get(circuit.phaseTerminalId);
    const neutralTerminal = nodeById.get(circuit.neutralTerminalId);
    const protectiveTerminal = nodeById.get(circuit.protectiveTerminalId);
    if (phaseTerminal?.kind !== "terminal" || phaseTerminal.terminal !== "phase") addError(`Линия ${circuit.lineMark}: фазная клемма`, "Не выбрана отдельная фазная клемма нагрузки.");
    if (neutralTerminal?.kind !== "terminal" || neutralTerminal.terminal !== "neutral") addError(`Линия ${circuit.lineMark}: N-клемма`, "Не выбрана отдельная N-клемма нагрузки.");
    if (protectiveTerminal?.kind !== "terminal" || protectiveTerminal.terminal !== "protective") addError(`Линия ${circuit.lineMark}: PE-клемма`, "Не выбрана отдельная PE-клемма нагрузки.");
    const protectivePath = pathExistsAvoiding(
      topology.connections,
      circuit.protectiveBusId,
      circuit.protectiveTerminalId,
      "PE",
      new Set(topology.nodes.filter((node) => node.kind === "rcd").map((node) => node.id)),
    );

    if (!circuit.phase) addMissing(`Линия ${circuit.lineMark}: фаза`, "Не назначена фаза линии.", `Фаза линии ${circuit.lineMark}`);
    else if (!phasePath) addMissing(`Линия ${circuit.lineMark}: фаза`, "Нет подтверждённого фазного пути через назначенные аппараты до клеммы нагрузки.", `Фазная цепь линии ${circuit.lineMark}`);
    if (!breaker) addError(`Линия ${circuit.lineMark}: автомат`, `В топологии не найден узел автомата ${circuit.breakerMark}.`);
    else if (breaker.poles == null) addMissing(`Линия ${circuit.lineMark}: полюсность автомата`, "Не указана полюсность группового автомата; нельзя определить, коммутируется ли N.", `Полюсность автомата ${circuit.breakerMark}`);
    if (breaker && (breaker.poles === 2 || breaker.poles === 4) &&
      pathExistsAvoiding(topology.connections, neutralStart, circuit.neutralTerminalId, "N", new Set([breaker.id]))) {
      addError(`Линия ${circuit.lineMark}: обход N группового автомата`, "Существует путь N в обход N-полюса группового автомата 2P/4P.");
    }
    if (breaker && (breaker.poles === 1 || breaker.poles === 3) &&
      pathExists(topology.connections, neutralStart, breaker.id, "N") &&
      pathExists(topology.connections, breaker.id, circuit.neutralTerminalId, "N")) {
      addError(`Линия ${circuit.lineMark}: N через групповой автомат`, "N проведён через групповой автомат без N-полюса (1P/3P).");
    }
    if (mainBreaker && circuit.phase && pathExistsAvoiding(topology.connections, topology.sourceNodeId, circuit.phaseTerminalId, circuit.phase, new Set([mainBreaker.id]))) {
      addError(`Линия ${circuit.lineMark}: обход вводного автомата`, "Существует фазный путь от ввода к нагрузке в обход вводного автомата QF1.");
    }
    if (breaker && circuit.phase && pathExistsAvoiding(topology.connections, topology.sourceNodeId, circuit.phaseTerminalId, circuit.phase, new Set([breaker.id]))) {
      addError(`Линия ${circuit.lineMark}: обход автомата`, `Существует фазный путь линии в обход автомата ${circuit.breakerMark}.`);
    }
    if (new Set(circuit.rcdMarks).size !== circuit.rcdMarks.length) {
      addError(`Линия ${circuit.lineMark}: УЗО`, "В списке УЗО одной цепи есть повторяющиеся маркировки.");
    }
    for (let index = 0; index < circuit.rcdMarks.length; index += 1) {
      const mark = circuit.rcdMarks[index]!;
      const rcdNode = rcdNodes[index];
      if (!rcdNode) {
        addError(`Линия ${circuit.lineMark}: УЗО`, `В топологии не найден узел УЗО ${mark}.`);
        continue;
      }
      if (rcdNode.poles == null) addMissing(`УЗО ${mark}: полюсность`, "Не указана полюсность УЗО.", `Полюсность УЗО ${mark}`);
      if (rcdNode.poles != null && rcdNode.poles !== 2 && rcdNode.poles !== 4) addError(`УЗО ${mark}: полюсность`, "Для УЗО должна быть указана корректная полюсность 2P или 4P.");
      if (circuit.phase && pathExistsAvoiding(topology.connections, topology.sourceNodeId, circuit.phaseTerminalId, circuit.phase, new Set([rcdNode.id]))) {
        addError(`Линия ${circuit.lineMark}: обход УЗО`, `Существует фазный путь линии в обход назначенного УЗО ${mark}.`);
      }
      if (pathExistsAvoiding(topology.connections, neutralStart, circuit.neutralTerminalId, "N", new Set([rcdNode.id]))) {
        addError(`Линия ${circuit.lineMark}: обход N через УЗО`, `Существует путь N линии в обход назначенного УЗО ${mark}.`);
      }
    }

    if (!neutralPath) addMissing(`Линия ${circuit.lineMark}: N`, "Нет подтверждённого пути N через назначенные УЗО и N-шину до клеммы нагрузки.", `N-цепь линии ${circuit.lineMark}`);
    if (mainBreaker && (mainBreaker.poles === 2 || mainBreaker.poles === 4) &&
      pathExistsAvoiding(topology.connections, neutralStart, circuit.neutralTerminalId, "N", new Set([mainBreaker.id]))) {
      addError(`Линия ${circuit.lineMark}: обход N вводного автомата`, "Существует путь N в обход N-полюса вводного автомата 2P/4P.");
    }
    if (mainBreaker && (mainBreaker.poles === 1 || mainBreaker.poles === 3) &&
      pathExists(topology.connections, neutralStart, mainBreaker.id, "N") &&
      pathExists(topology.connections, mainBreaker.id, circuit.neutralTerminalId, "N")) {
      addError(`Линия ${circuit.lineMark}: N через вводной автомат`, "В модели N проходит через вводной автомат без N-полюса (1P/3P).");
    }
    if (mainBreaker && (mainBreaker.poles === 1 || mainBreaker.poles === 3) && neutralPath?.includes(mainBreaker.id)) {
      addError(`Линия ${circuit.lineMark}: коммутация N вводным автоматом`, "N проведён через вводной автомат, у которого в модели нет коммутируемого N-полюса.");
    }
    if (!topology.nBusNodeIds.includes(circuit.neutralBusId) || nodeById.get(circuit.neutralBusId)?.kind !== "n-bus") {
      addError(`Линия ${circuit.lineMark}: N-шина`, "Для цепи выбрана N-шина, отсутствующая в списке N-шин проекта.");
    }
    const lastRcd = rcdNodes[rcdNodes.length - 1];
    if (lastRcd && !pathExists(topology.connections, lastRcd.id, circuit.neutralBusId, "N")) {
      addError(`Линия ${circuit.lineMark}: N-шина после УЗО`, `N-шина ${circuit.neutralBusId} не расположена электрически после последнего УЗО ${circuit.rcdMarks[circuit.rcdMarks.length - 1]}.`);
    }

    if (circuit.protectiveBusId !== topology.peBusNodeId) addError(`Линия ${circuit.lineMark}: PE-шина`, "Линия ссылается не на общую PE-шину проекта.");
    if (!protectivePath) addMissing(`Линия ${circuit.lineMark}: PE`, "Нет непрерывной PE-цепи от PE-шины до защитной клеммы нагрузки в обход всех УЗО.", `PE-цепь линии ${circuit.lineMark}`);

    const assignedRcdIds = new Set(rcdNodes.flatMap((node) => node ? [node.id] : []));
    for (const rcdNode of topology.nodes.filter((node) => node.kind === "rcd")) {
      const phaseTraversesRcd = !!circuit.phase &&
        !!pathExists(topology.connections, topology.sourceNodeId, rcdNode.id, circuit.phase) &&
        !!pathExists(topology.connections, rcdNode.id, circuit.phaseTerminalId, circuit.phase);
      const neutralTraversesRcd =
        !!pathExists(topology.connections, neutralStart, rcdNode.id, "N") &&
        !!pathExists(topology.connections, rcdNode.id, circuit.neutralTerminalId, "N");
      if ((phaseTraversesRcd || neutralTraversesRcd) && !assignedRcdIds.has(rcdNode.id)) {
        addError(`Линия ${circuit.lineMark}: неучтённое УЗО`, `Фактический граф проводников проходит через УЗО ${rcdNode.mark ?? rcdNode.id}, но оно отсутствует в списке УЗО этой линии.`);
      }
    }
    if (circuit.rcdMarks.length && (!phasePath || !neutralPath)) {
      addError(`Линия ${circuit.lineMark}: цепь УЗО`, "Фазный и нулевой рабочий проводники должны проходить через все назначенные УЗО этой цепи.");
    }
  }

  const busOwners = new Map<string, Set<string>>();
  for (const circuit of topology.circuits) {
    const finalRcdMark = circuit.rcdMarks[circuit.rcdMarks.length - 1];
    if (!finalRcdMark) continue;
    const owners = busOwners.get(circuit.neutralBusId) ?? new Set<string>();
    owners.add(finalRcdMark);
    busOwners.set(circuit.neutralBusId, owners);
  }
  for (const [busId, owners] of busOwners) {
    if (owners.size > 1) addError("Изоляция N-шин УЗО", `N-шина ${busId} объединяет выходы независимых УЗО: ${[...owners].join(", ")}.`);
  }

  for (const lineMark of expectedLineMarks) {
    if (!seenLines.has(lineMark)) addMissing(`Линия ${lineMark}: структурная цепь`, "Для линии конструктора не задана структурная электрическая цепь.", `Структурная цепь линии ${lineMark}`);
  }
  for (const lineMark of seenLines) {
    if (expectedLineMarks.length && !expectedLineMarks.includes(lineMark)) addError("Групповые цепи", `Топология содержит неизвестную линию ${lineMark}, которой нет в проекте.`);
  }

  if (!issues.length) {
    issues.push({
      title: "Структурная топология",
      status: "INSUFFICIENT_DATA",
      detail: "Связи проверены на непротиворечивость. Непрерывность PE/PEN и качество контактных соединений требуют подтверждения измерениями и осмотром.",
    });
    missing.add("Протокол измерения непрерывности PE/PEN и осмотр фактического монтажа");
  }
  return { checks: issues, missing: [...missing] };
}


/**
 * Создаёт только пустой каркас узлов по уже имеющимся маркировкам проекта.
 * Соединения намеренно НЕ генерируются: их должен подтвердить и заполнить инженер.
 */
export function createPanelTopologyDraft(
  design: {
    summary?: { main_breaker?: string };
    lines?: Array<{ mark: string; name?: string; phase?: string; rcd?: string; poles?: number }>;
    rcd_groups?: Array<{ mark: string; lines?: string[]; rating?: string }>;
  },
  system: PanelTopologySystem,
): PanelTopology {
  const mainBreakerText = design.summary?.main_breaker ?? "";
  const mainPolesMatch = /3P\+N|3Р\+N|4P|4Р/i.test(mainBreakerText) ? ["", "4"] : mainBreakerText.match(/\b([1-4])\s*[PР]\b/i);
  const nodes: PanelTopologyNode[] = [
    { id: "SRC", kind: "source", label: "Ввод питания" },
    { id: "MAIN-QF1", kind: "breaker", label: `Вводной автомат QF1 ${mainBreakerText}`.trim(), mark: "QF1", ...(mainPolesMatch ? { poles: Number(mainPolesMatch[1]) as 1 | 2 | 3 | 4 } : {}) },
    { id: "PE0", kind: "pe-bus", label: "Главная PE-шина" },
  ];
  if (system === "TN-C-S") {
    nodes.push({ id: "PEN-SPLIT", kind: "pen-split", label: "Единственная точка разделения PEN" });
  }
  if (system === "TT") {
    nodes.push({ id: "EARTH", kind: "earth", label: "Собственный заземлитель" });
  }
  const nBusNodeIds: string[] = ["N0"];
  nodes.push({ id: "N0", kind: "n-bus", label: "Общая N-шина без группового УЗО" });
  const groups = design.rcd_groups ?? [];
  for (const group of groups) {
    const safeMark = group.mark.replace(/[^A-Za-zА-Яа-я0-9_-]/g, "_");
    const rcdId = `RCD-${safeMark}`;
    const nBusId = `N-${safeMark}`;
    const polesMatch = group.rating?.match(/\b(2|4)\s*[PР]\b/i);
    nodes.push({ id: rcdId, kind: "rcd", label: `УЗО ${group.mark}`, mark: group.mark, ...(polesMatch ? { poles: Number(polesMatch[1]) as 2 | 4 } : {}) });
    nodes.push({ id: nBusId, kind: "n-bus", label: `N-шина после ${group.mark}` });
    nBusNodeIds.push(nBusId);
  }
  const circuits: PanelTopologyCircuit[] = [];
  for (const line of design.lines ?? []) {
    const safeMark = line.mark.replace(/[^A-Za-zА-Яа-я0-9_-]/g, "_");
    const phaseTerminalId = `L-${safeMark}`;
    const neutralTerminalId = `N-TERM-${safeMark}`;
    const protectiveTerminalId = `PE-TERM-${safeMark}`;
    nodes.push(
      { id: phaseTerminalId, kind: "terminal", label: `Фаза нагрузки ${line.mark}`, terminal: "phase" },
      { id: neutralTerminalId, kind: "terminal", label: `N нагрузки ${line.mark}`, terminal: "neutral" },
      { id: protectiveTerminalId, kind: "terminal", label: `PE нагрузки ${line.mark}`, terminal: "protective" },
      { id: `BRK-${safeMark}`, kind: "breaker", label: `Автомат ${line.mark}`, mark: line.mark, ...(line.poles != null && line.poles >= 1 && line.poles <= 4 ? { poles: line.poles as 1 | 2 | 3 | 4 } : {}) },
    );
    const lineGroups = groups.filter((item) => (item.lines ?? []).includes(line.mark));
    const rcdMarks = lineGroups.map((group) => group.mark);
    const finalRcdMark = rcdMarks[rcdMarks.length - 1] ?? "";
    const safeRcdMark = finalRcdMark.replace(/[^A-Za-zА-Яа-я0-9_-]/g, "_");
    circuits.push({
      lineMark: line.mark,
      phase: /^L[123]$/.test(line.phase ?? "") ? line.phase as "L1" | "L2" | "L3" : "",
      phaseTerminalId,
      neutralTerminalId,
      protectiveTerminalId,
      breakerMark: line.mark,
      rcdMarks,
      neutralBusId: finalRcdMark ? `N-${safeRcdMark}` : "N0",
      protectiveBusId: "PE0",
    });
  }
  return {
    version: 1,
    system,
    sourceNodeId: "SRC",
    mainBreakerNodeId: "MAIN-QF1",
    ...(system === "TN-C-S" ? { penSplitNodeId: "PEN-SPLIT" } : {}),
    peBusNodeId: "PE0",
    nBusNodeIds,
    nodes,
    connections: [],
    circuits,
  };
}

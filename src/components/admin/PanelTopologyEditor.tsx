import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createPanelTopologyDraft,
  type PanelConductor,
  type PanelTopology,
  type PanelTopologyNode,
  type PanelTopologyNodeKind,
  type PanelTopologySystem,
} from "@/lib/panel-topology";
import type { PanelDesign } from "@/lib/panel";

type Props = {
  design: PanelDesign;
  grounding: string;
  topology?: PanelTopology;
  onChange: (topology: PanelTopology) => void;
};

const nodeKinds: { value: PanelTopologyNodeKind; label: string }[] = [
  { value: "source", label: "Источник" },
  { value: "pen-split", label: "Разделение PEN" },
  { value: "pe-bus", label: "PE-шина" },
  { value: "n-bus", label: "N-шина" },
  { value: "rcd", label: "УЗО / дифзащита" },
  { value: "breaker", label: "Автомат" },
  { value: "terminal", label: "Клемма нагрузки" },
  { value: "earth", label: "Заземлитель" },
  { value: "bonding", label: "Система уравнивания потенциалов" },
  { value: "enclosure", label: "Корпус щита" },
];
const conductors: PanelConductor[] = ["L1", "L2", "L3", "PEN", "PE", "N"];
const selectClass = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";
const fieldClass = "grid min-w-0 gap-1.5";

function systemFrom(value: string): PanelTopologySystem {
  if (value === "TN-S" || value === "TN-C" || value === "TT") return value;
  return "TN-C-S";
}

export function PanelTopologyEditor({ design, grounding, topology, onChange }: Props) {
  const update = (patch: Partial<PanelTopology>) => {
    if (topology) onChange({ ...topology, ...patch });
  };
  const updateNode = (index: number, patch: Partial<PanelTopologyNode>) => {
    if (!topology) return;
    const nodes = topology.nodes.map((node, i) => i === index ? { ...node, ...patch } : node);
    onChange({ ...topology, nodes });
  };
  const nodeOptions = topology?.nodes ?? [];
  const terminalOptions = nodeOptions.filter((node) => node.kind === "terminal");
  const breakerOptions = nodeOptions.filter((node) => node.kind === "breaker" && node.id !== topology?.mainBreakerNodeId);
  const busOptions = nodeOptions.filter((node) => node.kind === "n-bus");
  const peOptions = nodeOptions.filter((node) => node.kind === "pe-bus");

  if (!topology) {
    return (
      <section className="rounded-xl border bg-card p-4 sm:p-6">
        <h3 className="font-semibold">Структурная схема электрических соединений</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Здесь задаются реальные узлы и связи PEN, PE, N, УЗО и групповых линий.
          Каркас создаст только список узлов по маркировкам проекта — электрические соединения автоматически не предполагаются.
        </p>
        <Button
          className="mt-3"
          variant="outline"
          onClick={() => onChange(createPanelTopologyDraft(design, systemFrom(grounding)))}
        >
          Создать каркас структурной схемы
        </Button>
      </section>
    );
  }

  return (
    <section className="rounded-xl border bg-card p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">Структурная схема электрических соединений</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Версия {topology.version}. Пустые связи не считаются подтверждёнными. Сейчас проверяется одна фаза на линию; для линий 3P/4P валидатор честно вернёт недостаточность данных. После редактирования сохраните сессию.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => onChange(createPanelTopologyDraft(design, systemFrom(grounding)))}>
          Пересоздать пустой каркас
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className={fieldClass}>
          <Label>Система заземления</Label>
          <select className={selectClass} value={topology.system} onChange={(e) => update({ system: e.target.value as PanelTopologySystem })}>
            <option value="TN-C-S">TN-C-S</option><option value="TN-S">TN-S</option><option value="TN-C" disabled>TN-C — пока не поддерживается</option><option value="TT">TT</option>
          </select>
        </div>
        <div className={fieldClass}>
          <Label>Вводной автомат</Label>
          <select className={selectClass} value={topology.mainBreakerNodeId ?? ""} onChange={(e) => update({ mainBreakerNodeId: e.target.value || null })}>
            <option value="">Не выбран</option>{nodeOptions.filter((n) => n.kind === "breaker").map((n) => <option key={n.id} value={n.id}>{n.mark || n.label} · {n.id}</option>)}
          </select>
        </div>
        <div className={fieldClass}>
          <Label>Узел источника</Label>
          <select className={selectClass} value={topology.sourceNodeId} onChange={(e) => update({ sourceNodeId: e.target.value })}>
            <option value="">Не выбран</option>{nodeOptions.filter((n) => n.kind === "source").map((n) => <option key={n.id} value={n.id}>{n.label} · {n.id}</option>)}
          </select>
        </div>
        {topology.system === "TN-C-S" && <div className={fieldClass}>
          <Label>Единственная точка разделения PEN</Label>
          <select className={selectClass} value={topology.penSplitNodeId ?? ""} onChange={(e) => update({ penSplitNodeId: e.target.value || null })}>
            <option value="">Не выбрана</option>{nodeOptions.filter((n) => n.kind === "pen-split").map((n) => <option key={n.id} value={n.id}>{n.label} · {n.id}</option>)}
          </select>
        </div>}
        <div className={fieldClass}>
          <Label>Главная PE-шина</Label>
          <select className={selectClass} value={topology.peBusNodeId} onChange={(e) => update({ peBusNodeId: e.target.value })}>
            <option value="">Не выбрана</option>{peOptions.map((n) => <option key={n.id} value={n.id}>{n.label} · {n.id}</option>)}
          </select>
        </div>
        <div className={fieldClass}>
          <Label>ID N-шин (через запятую)</Label>
          <Input value={topology.nBusNodeIds.join(", ")} onChange={(e) => update({ nBusNodeIds: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} placeholder="N-QD1, N-QD2" />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">Узлы и клеммы</h4><Button size="sm" variant="outline" onClick={() => update({ nodes: [...topology.nodes, { id: `NODE-${topology.nodes.length + 1}`, kind: "terminal", label: "Новый узел" }] })}>Добавить узел</Button></div>
        {topology.nodes.map((node, index) => (
          <div key={`${node.id}-${index}`} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className={fieldClass}><Label>ID</Label><Input value={node.id} onChange={(e) => updateNode(index, { id: e.target.value })} /></div>
            <div className={fieldClass}><Label>Тип</Label><select className={selectClass} value={node.kind} onChange={(e) => updateNode(index, { kind: e.target.value as PanelTopologyNodeKind })}>{nodeKinds.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}</select></div>
            <div className={fieldClass}><Label>Название</Label><Input value={node.label} onChange={(e) => updateNode(index, { label: e.target.value })} /></div>
            <div className={fieldClass}><Label>Маркировка аппарата</Label><Input value={node.mark ?? ""} onChange={(e) => updateNode(index, { mark: e.target.value || undefined })} placeholder="QD1 / QF2" /></div>
            <div className="flex items-end gap-2">
              {node.kind === "terminal" && <select className={selectClass} value={node.terminal ?? ""} onChange={(e) => updateNode(index, { terminal: (e.target.value || undefined) as PanelTopologyNode["terminal"] })}><option value="">Роль клеммы</option><option value="phase">Фаза</option><option value="neutral">N</option><option value="protective">PE</option></select>}
              {node.kind === "rcd" && <select className={selectClass} value={node.poles ?? ""} onChange={(e) => updateNode(index, { poles: e.target.value ? Number(e.target.value) as 2 | 4 : undefined })}><option value="">Полюса УЗО</option><option value="2">2P</option><option value="4">4P</option></select>}
              {node.kind === "breaker" && <select className={selectClass} value={node.poles ?? ""} onChange={(e) => updateNode(index, { poles: e.target.value ? Number(e.target.value) as 1 | 2 | 3 | 4 : undefined })}><option value="">Полюса автомата</option><option value="1">1P</option><option value="2">2P</option><option value="3">3P</option><option value="4">4P</option></select>}
              <Button size="sm" variant="ghost" onClick={() => update({ nodes: topology.nodes.filter((_, i) => i !== index) })}>Удалить</Button>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">Проводники и соединения</h4><Button size="sm" variant="outline" onClick={() => update({ connections: [...topology.connections, { id: `C-${topology.connections.length + 1}`, from: "", to: "", conductor: "L1" }] })}>Добавить связь</Button></div>
        {!topology.connections.length && <p className="text-sm text-muted-foreground">Связей пока нет. Добавьте каждую электрическую связь отдельно, указав проводник и оба узла.</p>}
        {topology.connections.map((edge, index) => (
          <div key={`${edge.id}-${index}`} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className={fieldClass}><Label>ID связи</Label><Input value={edge.id} onChange={(e) => update({ connections: topology.connections.map((item, i) => i === index ? { ...item, id: e.target.value } : item) })} /></div>
            <div className={fieldClass}><Label>От узла</Label><select className={selectClass} value={edge.from} onChange={(e) => update({ connections: topology.connections.map((item, i) => i === index ? { ...item, from: e.target.value } : item) })}><option value="">Не выбран</option>{nodeOptions.map((n) => <option key={n.id} value={n.id}>{n.label} · {n.id}</option>)}</select></div>
            <div className={fieldClass}><Label>К узлу</Label><select className={selectClass} value={edge.to} onChange={(e) => update({ connections: topology.connections.map((item, i) => i === index ? { ...item, to: e.target.value } : item) })}><option value="">Не выбран</option>{nodeOptions.map((n) => <option key={n.id} value={n.id}>{n.label} · {n.id}</option>)}</select></div>
            <div className={fieldClass}><Label>Проводник</Label><select className={selectClass} value={edge.conductor} onChange={(e) => update({ connections: topology.connections.map((item, i) => i === index ? { ...item, conductor: e.target.value as PanelConductor } : item) })}>{conductors.map((conductor) => <option key={conductor} value={conductor}>{conductor}</option>)}</select></div>
            <div className="flex items-end"><Button size="sm" variant="ghost" onClick={() => update({ connections: topology.connections.filter((_, i) => i !== index) })}>Удалить связь</Button></div>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">Цепи групповых линий</h4><Button size="sm" variant="outline" onClick={() => update({ circuits: [...topology.circuits, { lineMark: "", phase: "", phaseTerminalId: "", neutralTerminalId: "", protectiveTerminalId: "", breakerMark: "", rcdMarks: [], neutralBusId: "", protectiveBusId: topology.peBusNodeId }] })}>Добавить цепь</Button></div>
        {topology.circuits.map((circuit, index) => (
          <div key={`${circuit.lineMark}-${index}`} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className={fieldClass}><Label>Маркировка линии</Label><select className={selectClass} value={circuit.lineMark} onChange={(e) => update({ circuits: topology.circuits.map((item, i) => i === index ? { ...item, lineMark: e.target.value } : item) })}><option value="">Не выбрана</option>{(design.lines ?? []).map((line) => <option key={line.mark} value={line.mark}>{line.mark} · {line.name}</option>)}</select></div>
            <div className={fieldClass}><Label>Фаза</Label><select className={selectClass} value={circuit.phase} onChange={(e) => update({ circuits: topology.circuits.map((item, i) => i === index ? { ...item, phase: e.target.value as typeof circuit.phase } : item) })}><option value="">Не назначена</option><option value="L1">L1</option><option value="L2">L2</option><option value="L3">L3</option></select></div>
            <div className={fieldClass}><Label>Автомат</Label><select className={selectClass} value={circuit.breakerMark} onChange={(e) => update({ circuits: topology.circuits.map((item, i) => i === index ? { ...item, breakerMark: e.target.value } : item) })}><option value="">Не выбран</option>{breakerOptions.map((n) => <option key={n.id} value={n.mark ?? ""}>{n.mark} · {n.id}</option>)}</select></div>
            <div className={fieldClass}><Label>УЗО по ходу цепи от ввода к нагрузке</Label><Input value={circuit.rcdMarks.join(", ")} placeholder="QD1, QD2" onChange={(e) => update({ circuits: topology.circuits.map((item, i) => i === index ? { ...item, rcdMarks: e.target.value.split(",").map((mark) => mark.trim()).filter(Boolean) } : item) })} /></div>
            <div className={fieldClass}><Label>Фазная клемма</Label><select className={selectClass} value={circuit.phaseTerminalId} onChange={(e) => update({ circuits: topology.circuits.map((item, i) => i === index ? { ...item, phaseTerminalId: e.target.value } : item) })}><option value="">Не выбрана</option>{terminalOptions.filter((n) => n.terminal === "phase").map((n) => <option key={n.id} value={n.id}>{n.label} · {n.id}</option>)}</select></div>
            <div className={fieldClass}><Label>N-клемма</Label><select className={selectClass} value={circuit.neutralTerminalId} onChange={(e) => update({ circuits: topology.circuits.map((item, i) => i === index ? { ...item, neutralTerminalId: e.target.value } : item) })}><option value="">Не выбрана</option>{terminalOptions.filter((n) => n.terminal === "neutral").map((n) => <option key={n.id} value={n.id}>{n.label} · {n.id}</option>)}</select></div>
            <div className={fieldClass}><Label>PE-клемма</Label><select className={selectClass} value={circuit.protectiveTerminalId} onChange={(e) => update({ circuits: topology.circuits.map((item, i) => i === index ? { ...item, protectiveTerminalId: e.target.value } : item) })}><option value="">Не выбрана</option>{terminalOptions.filter((n) => n.terminal === "protective").map((n) => <option key={n.id} value={n.id}>{n.label} · {n.id}</option>)}</select></div>
            <div className={fieldClass}><Label>N-шина</Label><select className={selectClass} value={circuit.neutralBusId} onChange={(e) => update({ circuits: topology.circuits.map((item, i) => i === index ? { ...item, neutralBusId: e.target.value } : item) })}><option value="">Не выбрана</option>{busOptions.map((n) => <option key={n.id} value={n.id}>{n.label} · {n.id}</option>)}</select></div>
            <div className={fieldClass}><Label>PE-шина</Label><select className={selectClass} value={circuit.protectiveBusId} onChange={(e) => update({ circuits: topology.circuits.map((item, i) => i === index ? { ...item, protectiveBusId: e.target.value } : item) })}><option value="">Не выбрана</option>{peOptions.map((n) => <option key={n.id} value={n.id}>{n.label} · {n.id}</option>)}</select></div>
            <div className="flex items-end"><Button size="sm" variant="ghost" onClick={() => update({ circuits: topology.circuits.filter((_, i) => i !== index) })}>Удалить цепь</Button></div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Важно: каркас не заменяет однолинейную схему, расчёт токов и проверку измерениями. Статус OK не выдаётся только по наличию подписей узлов.
      </p>
    </section>
  );
}

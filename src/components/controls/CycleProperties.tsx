"use client";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmt } from "@/lib/format";
import { kindName, stateLabel } from "@/lib/layout/cycle";
import { gases } from "@/lib/presets/cycle";
import type { CycleSolution } from "@/lib/solvers/cycle";
import { useCycleAnalysis, useCycleStore } from "@/store/cycleState";
import type { CycleSystem, Device, Process, ProcessKind, Target } from "@/types/cycle";
import { NumberSlider } from "./NumberSlider";

const devices: Record<Device, string> = {
  compressor: "Compressor",
  pump: "Pump",
  turbine: "Turbine",
  piston: "Piston stroke",
  combustor: "Combustor",
  boiler: "Boiler",
  heater: "Heater",
  cooler: "Cooler",
  condenser: "Condenser",
  valve: "Throttle valve",
};

const targetNames: Record<Target["kind"], string> = {
  pressure: "Pressure",
  pressureRatio: "Pressure ratio p_end/p_start",
  volumeRatio: "Volume ratio v_end/v_start",
  temperature: "Temperature",
  heat: "Heat added q",
  quality: "Quality x",
  match: "Same as an earlier state",
  close: "Back to state 1",
};

/** Process kinds and targets that the solver supports for this fluid and mode. */
function allowedKinds(sys: CycleSystem): ProcessKind[] {
  if (sys.fluid.kind === "steam") return ["isentropic", "isobaric", "throttle"];
  return sys.mode === "piston" ? ["isentropic", "isobaric", "isochoric", "isothermal"] : ["isentropic", "isobaric", "isochoric", "isothermal", "throttle"];
}
function allowedTargets(sys: CycleSystem, kind: ProcessKind): Target["kind"][] {
  const steam = sys.fluid.kind === "steam";
  const list: Record<ProcessKind, Target["kind"][]> = {
    isentropic: steam ? ["pressure", "pressureRatio", "match", "close"] : ["pressure", "pressureRatio", "volumeRatio", "temperature", "match", "close"],
    isobaric: steam ? ["temperature", "heat", "quality", "match", "close"] : ["temperature", "volumeRatio", "heat", "match", "close"],
    isochoric: ["temperature", "pressure", "pressureRatio", "heat", "match", "close"],
    isothermal: ["pressure", "pressureRatio", "volumeRatio", "heat", "match", "close"],
    throttle: ["pressure", "pressureRatio", "match", "close"],
  };
  return list[kind];
}

// A new target starts from the current end state, so switching kinds does not jump the cycle.
function defaultTarget(kind: Target["kind"], i: number, sol: CycleSolution | null, sys: CycleSystem): Target {
  const n = sys.processes.length;
  const a = sol?.states[i];
  const b = sol?.states[(i + 1) % n];
  switch (kind) {
    case "pressure":
      return { kind, p: b?.p ?? 100e3 };
    case "pressureRatio":
      return { kind, r: a && b ? b.p / a.p : 2 };
    case "volumeRatio":
      return { kind, r: a && b ? b.v / a.v : 0.5 };
    case "temperature":
      return { kind, T: b?.T ?? 500 };
    case "heat":
      return { kind, q: sol ? sol.processes[i].q : 100e3 };
    case "quality":
      return { kind, x: b?.x ?? 0 };
    case "match":
      return { kind, property: "p", state: 1 };
    case "close":
      return { kind };
  }
}

/** Editor for the selected process; with nothing selected, the cycle itself. */
export function CycleProperties() {
  const system = useCycleStore((s) => s.system);
  const selection = useCycleStore((s) => s.selection);
  const updateProcess = useCycleStore((s) => s.updateProcess);
  const result = useCycleAnalysis();
  const sol = result.ok ? result : null;

  const i = selection?.kind === "process" ? system.processes.findIndex((p) => p.id === selection.id) : -1;
  if (i < 0) return <CycleSettings />;
  const proc = system.processes[i];
  const set = (patch: Partial<Process>) => updateProcess(proc.id, patch);
  const flow = system.mode === "flow";

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">
        {stateLabel(system, i)} {proc.label}
      </h3>
      <label className="flex items-center justify-between gap-2 text-sm font-medium">
        Label
        <Input className="h-7 w-40 text-right" maxLength={40} value={proc.label} onChange={(e) => set({ label: e.target.value })} />
      </label>
      <Choice label="Device" value={proc.device} options={Object.entries(devices).filter(([d]) => flow || d === "piston")} onChange={(device) => set({ device: device as Device })} />
      <Choice
        label="Process"
        value={proc.kind}
        options={allowedKinds(system).map((k) => [k, kindName[k]])}
        onChange={(kind) => {
          const k = kind as ProcessKind;
          const target = allowedTargets(system, k).includes(proc.target.kind) ? proc.target : defaultTarget(allowedTargets(system, k)[0], i, sol, system);
          set({ kind: k, target });
        }}
      />
      <Choice
        label="Ends at"
        value={proc.target.kind}
        options={allowedTargets(system, proc.kind)
          .filter((t) => t !== "close" || i === system.processes.length - 1)
          .map((t) => [t, targetNames[t]])}
        onChange={(kind) => set({ target: defaultTarget(kind as Target["kind"], i, sol, system) })}
      />
      <TargetEditor proc={proc} index={i} sol={sol} system={system} onChange={(target) => set({ target })} />
      {proc.kind === "isentropic" && flow && (
        <NumberSlider
          label="Isentropic efficiency"
          unit="%"
          min={40}
          max={100}
          step={1}
          hardMin={1}
          value={(proc.efficiency ?? 1) * 100}
          onChange={(v) => set({ efficiency: Math.min(v, 100) / 100 })}
        />
      )}
      {sol && (
        <p className="text-xs text-muted-foreground tabular-nums">
          q = {fmt(sol.processes[i].q / 1e3)} kJ/kg · w = {fmt(sol.processes[i].w / 1e3)} kJ/kg
        </p>
      )}
    </div>
  );
}

function TargetEditor({ proc, index, sol, system, onChange }: { proc: Process; index: number; sol: CycleSolution | null; system: CycleSystem; onChange: (t: Target) => void }) {
  const t = proc.target;
  switch (t.kind) {
    case "pressure":
      return <NumberSlider label="p at the end" unit="kPa" log min={1} max={system.fluid.kind === "steam" ? 16500 : 20000} hardMin={0.7} value={t.p / 1e3} onChange={(v) => onChange({ ...t, p: v * 1e3 })} />;
    case "pressureRatio":
      return <NumberSlider label="p_end / p_start" log min={0.01} max={100} hardMin={1e-4} value={t.r} onChange={(r) => onChange({ ...t, r })} />;
    case "volumeRatio":
      return (
        <div className="space-y-1">
          <NumberSlider label="v_end / v_start" log min={0.01} max={100} hardMin={1e-4} value={t.r} onChange={(r) => onChange({ ...t, r })} />
          <p className="text-xs text-muted-foreground">{t.r < 1 ? `Compression ratio v_start/v_end = ${fmt(1 / t.r)}` : `Expansion (e.g. cut-off) ratio = ${fmt(t.r)}`}</p>
        </div>
      );
    case "temperature":
      return (
        <div className="space-y-1">
          <NumberSlider label="T at the end" unit="K" min={200} max={2200} step={5} hardMin={1} value={t.T} onChange={(T) => onChange({ ...t, T })} />
          <p className="text-xs text-muted-foreground">= {fmt(t.T - 273.15)} °C</p>
        </div>
      );
    case "heat":
      return <NumberSlider label="Heat added q" unit="kJ/kg" min={-3000} max={3000} step={10} value={t.q / 1e3} onChange={(q) => onChange({ ...t, q: q * 1e3 })} />;
    case "quality":
      return <NumberSlider label="Quality x" min={0} max={1} step={0.01} hardMin={0} value={t.x} onChange={(x) => onChange({ ...t, x: Math.min(x, 1) })} />;
    case "match":
      return (
        <div className="flex gap-2">
          <Choice label="Property" value={t.property} options={[["p", "pressure"], ["v", "volume"], ["T", "temperature"]]} onChange={(property) => onChange({ ...t, property: property as "p" | "v" | "T" })} />
          <Choice
            label="of state"
            value={String(t.state)}
            options={Array.from({ length: index + 1 }, (_, k) => [String(k + 1), String(k + 1)])}
            onChange={(state) => onChange({ ...t, state: Number(state) })}
          />
        </div>
      );
    case "close":
      return <p className="text-sm text-muted-foreground">{sol ? "The cycle returns to state 1." : "This process must return the cycle to state 1."}</p>;
  }
}

function CycleSettings() {
  const system = useCycleStore((s) => s.system);
  const setSystem = useCycleStore((s) => s.setSystem);
  const fluidName = system.fluid.kind === "steam" ? "Steam (IAPWS-IF97)" : system.fluid.name;
  const start = system.start;

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">Cycle</h3>
      <Choice
        label="Working fluid"
        value={fluidName}
        options={[...gases.map((g) => [g.name, g.name] as [string, string]), ["Steam (IAPWS-IF97)", "Steam (IAPWS-IF97)"]]}
        onChange={(name) => {
          if (name.startsWith("Steam")) setSystem({ fluid: { kind: "steam" }, mode: "flow", start: { p: 10e3, x: 0 } });
          else setSystem({ fluid: gases.find((g) => g.name === name)!, ...(system.fluid.kind === "steam" && { start: { p: 100e3, T: 300 } }) });
        }}
      />
      <Choice
        label="Model"
        value={system.mode}
        options={system.fluid.kind === "steam" ? [["flow", "Steady-flow devices"]] : [["piston", "Closed piston-cylinder"], ["flow", "Steady-flow devices"]]}
        onChange={(mode) => setSystem({ mode: mode as CycleSystem["mode"] })}
      />
      <div className="space-y-3 rounded-md border p-2">
        <div className="text-sm font-medium">State 1</div>
        <NumberSlider label="Pressure p₁" unit="kPa" log min={1} max={16500} hardMin={0.7} value={start.p / 1e3} onChange={(v) => setSystem({ start: { ...start, p: v * 1e3 } })} />
        {"T" in start ? (
          <NumberSlider label="Temperature T₁" unit="K" min={200} max={1500} step={1} hardMin={1} value={start.T} onChange={(T) => setSystem({ start: { p: start.p, T } })} />
        ) : (
          <NumberSlider label="Quality x₁" min={0} max={1} step={0.01} hardMin={0} value={start.x} onChange={(x) => setSystem({ start: { p: start.p, x: Math.min(x, 1) } })} />
        )}
      </div>
      <p className="text-xs text-muted-foreground">Click a device or a process line to edit it. Processes run in order and must return to state 1.</p>
    </div>
  );
}

function Choice({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-1 items-center justify-between gap-2 text-sm font-medium">
      {label}
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger size="sm" className="w-48">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([v, name]) => (
            <SelectItem key={v} value={v}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}

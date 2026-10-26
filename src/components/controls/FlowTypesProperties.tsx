"use client";

import type { ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmt, fmtSci } from "@/lib/format";
import { DYE_COLOURS } from "@/lib/layout/flowTypes";
import { flowForRe, flowFluids } from "@/lib/presets/flowTypes";
import { meanFlowAt, meterReading, pipeLength, regimeOf, solveFlowTypes } from "@/lib/solvers/flowTypes";
import { useDyeSim } from "@/store/dyeSim";
import { useFlowTypesStore } from "@/store/flowTypesState";
import type { FlowSchedule } from "@/types/flowTypes";
import { NumberSlider } from "./NumberSlider";

const LPM = 60000; // L/min per m³/s

/** Editor for the selected section, needle or paddle wheel; with nothing selected, the fluid and valve. */
export function FlowTypesProperties() {
  const system = useFlowTypesStore((s) => s.system);
  const selection = useFlowTypesStore((s) => s.selection);
  const t = useDyeSim((s) => s.tShown);
  const { update } = useFlowTypesStore.getState();
  const L = pipeLength(system);

  if (!selection) return <ApparatusSettings />;

  if (selection.kind === "sections") {
    const i = system.sections.findIndex((s) => s.id === selection.id);
    const s = system.sections[i];
    if (!s) return null;
    const sol = solveFlowTypes(system, t);
    const r = sol.ok ? sol.sections[i] : undefined;
    const pair = (v: [number, number], f = (x: number) => fmt(x)) => (Math.abs(v[0] - v[1]) < 1e-9 * Math.abs(v[0]) ? f(v[0]) : `${f(v[0])} → ${f(v[1])}`);
    return (
      <div className="space-y-4">
        <h3 className="text-sm font-semibold">
          Pipe section {i + 1} of {system.sections.length}
        </h3>
        <NumberSlider label="Length" unit="m" min={0.05} max={3} step={0.05} hardMin={0.001} value={s.length} onChange={(length) => update("sections", s.id, { length })} />
        <NumberSlider label="Inlet diameter" unit="mm" log min={5} max={100} hardMin={0.5} value={s.dIn * 1000} onChange={(v) => update("sections", s.id, { dIn: v / 1000 })} />
        <NumberSlider label="Outlet diameter" unit="mm" log min={5} max={100} hardMin={0.5} value={s.dOut * 1000} onChange={(v) => update("sections", s.id, { dOut: v / 1000 })} />
        {r &&
          readout([
            ["Mean velocity V", `${pair(r.V)} m/s`],
            ["Reynolds number", pair(r.Re, (x) => fmtSci(x))],
            ["Regime", pair([r.Re[0], r.Re[1]], regimeOf)],
            ...(system.fluid.gas ? ([["Mach number", pair(r.M)]] as [string, string][]) : []),
          ])}
        <p className="text-xs text-muted-foreground">Different diameters make a taper. A jump between sections is a sudden change, where the profile starts developing again.</p>
      </div>
    );
  }

  if (selection.kind === "injectors") {
    const i = system.injectors.findIndex((s) => s.id === selection.id);
    const n = system.injectors[i];
    if (!n) return null;
    return (
      <div className="space-y-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <span className="size-3 rounded-full" style={{ background: DYE_COLOURS[i % DYE_COLOURS.length] }} /> Dye needle {i + 1}
        </h3>
        <NumberSlider label="Position along the pipe x" unit="m" min={0} max={L} step={0.01} hardMin={0} value={n.x} onChange={(x) => update("injectors", n.id, { x: Math.min(x, L) })} />
        <NumberSlider label="Radial position r/R" min={-0.95} max={0.95} step={0.01} value={n.r} onChange={(r) => update("injectors", n.id, { r: Math.max(-0.95, Math.min(0.95, r)) })} />
        <p className="text-xs text-muted-foreground">Drag the needle tip in the 2D view. Dye released steadily traces a streakline.</p>
      </div>
    );
  }

  const i = system.meters.findIndex((s) => s.id === selection.id);
  const m = system.meters[i];
  if (!m) return null;
  const sol = solveFlowTypes(system, t);
  const reading = sol.ok ? meterReading(system, m, t) : null;
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">Paddle wheel {i + 1}</h3>
      <NumberSlider label="Position along the pipe x" unit="m" min={0} max={L} step={0.01} hardMin={0} value={m.x} onChange={(x) => update("meters", m.id, { x: Math.min(x, L) })} />
      <NumberSlider label="Radial position r/R" min={-0.95} max={0.95} step={0.01} value={m.r} onChange={(r) => update("meters", m.id, { r: Math.max(-0.95, Math.min(0.95, r)) })} />
      {reading && (
        <>
          {readout([
            ["Local velocity u", `${fmt(reading.u)} m/s`],
            ["Rotation ω (wheel speed)", reading.irrotational ? "0" : `${fmt(reading.rotation)} rad/s (${fmt((reading.rotation / (2 * Math.PI)) * 60)} rev/min)`],
            ["Vorticity 2ω", reading.irrotational ? "0" : `${fmt(reading.vorticity)} s⁻¹`],
            ["Fluid here", reading.turbulent ? "turbulent (mean profile)" : "laminar"],
          ])}
          <p className="text-sm">
            {reading.irrotational ? (
              <>
                <b>Irrotational here:</b> the wheel is carried along but does not turn, because the fluid on both sides moves at the same speed.
              </>
            ) : (
              <>
                <b>Rotational here:</b> the fluid {m.r > 0 ? "below" : "above"} the wheel moves faster than the fluid {m.r > 0 ? "above" : "below"} it, so it turns{" "}
                {reading.rotation > 0 ? "anticlockwise" : "clockwise"}.
              </>
            )}
          </p>
        </>
      )}
    </div>
  );
}

function readout(rows: [string, string][]) {
  return (
    <dl className="space-y-0.5 rounded-md border px-2 py-1.5 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-2">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="text-right font-medium tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const scheduleNames: Record<FlowSchedule["kind"], string> = {
  steady: "Steady: valve held",
  ramp: "Valve opening or closing",
  pulsating: "Pulsating",
};

// Switching the schedule keeps the flow rate the lecturer had set.
function convert(s: FlowSchedule, kind: FlowSchedule["kind"]): FlowSchedule {
  const Q = s.kind === "ramp" ? s.Q1 : s.Q;
  if (kind === "steady") return { kind, Q };
  if (kind === "ramp") return { kind, Q0: Q / 4, Q1: Q, duration: 30 };
  return { kind, Q, amplitude: 0.5, period: 4 };
}

function ApparatusSettings() {
  const system = useFlowTypesStore((s) => s.system);
  const { setFluid, setFlow } = useFlowTypesStore.getState();
  const flow = system.flow;

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">Apparatus</h3>
      <Row label="Fluid">
        <Select value={system.fluid.name} onValueChange={(name) => setFluid(flowFluids.find((f) => f.name === name)!)}>
          <SelectTrigger size="sm" className="w-44">
            <SelectValue placeholder="Custom" />
          </SelectTrigger>
          <SelectContent>
            {flowFluids.map((f) => (
              <SelectItem key={f.name} value={f.name}>
                {f.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Row>
      <Row label="Valve">
        <Select value={flow.kind} onValueChange={(k) => setFlow(convert(flow, k as FlowSchedule["kind"]))}>
          <SelectTrigger size="sm" className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(scheduleNames) as FlowSchedule["kind"][]).map((k) => (
              <SelectItem key={k} value={k}>
                {scheduleNames[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Row>

      {flow.kind === "steady" && <RateSlider label="Flow" Q={flow.Q} onChange={(Q) => setFlow({ ...flow, Q })} />}
      {flow.kind === "ramp" && (
        <>
          <RateSlider label="At the start" Q={flow.Q0} onChange={(Q0) => setFlow({ ...flow, Q0 })} />
          <RateSlider label="At the end" Q={flow.Q1} onChange={(Q1) => setFlow({ ...flow, Q1 })} />
          <NumberSlider label="Time taken" unit="s" min={2} max={120} step={1} hardMin={0.1} value={flow.duration} onChange={(duration) => setFlow({ ...flow, duration })} />
          <p className="text-xs text-muted-foreground">Restart to run the valve change again from t = 0.</p>
        </>
      )}
      {flow.kind === "pulsating" && (
        <>
          <RateSlider label="Mean flow" Q={flow.Q} onChange={(Q) => setFlow({ ...flow, Q })} />
          <NumberSlider label="Amplitude" unit="% of Q" min={0} max={95} step={1} hardMin={0} value={flow.amplitude * 100} onChange={(v) => setFlow({ ...flow, amplitude: Math.min(v, 100) / 100 })} />
          <NumberSlider label="Period" unit="s" min={0.5} max={20} step={0.1} hardMin={0.05} value={flow.period} onChange={(period) => setFlow({ ...flow, period })} />
        </>
      )}
      <p className="text-xs text-muted-foreground">Select a pipe section, needle or paddle wheel in the view to edit it.</p>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm font-medium">
      {label}
      {children}
    </div>
  );
}

/** A liquid's flow is set by its inlet Reynolds number; a gas's by Q, with Re and M shown. */
function RateSlider({ label, Q, onChange }: { label: string; Q: number; onChange: (Q: number) => void }) {
  const system = useFlowTypesStore((s) => s.system);
  const { fluid } = system;
  const D = system.sections[0].dIn;
  const mean = meanFlowAt(system, D, Q);
  if (!fluid.gas) {
    return (
      <div className="space-y-1">
        <NumberSlider label={`${label}: Re at the inlet`} log min={50} max={20000} hardMin={0} value={Number(mean.Re.toPrecision(4))} onChange={(Re) => onChange(flowForRe(Re, D, fluid))} />
        <p className="text-xs text-muted-foreground tabular-nums">
          Q = {fmt(Q * LPM)} L/min · V = {fmt(mean.V)} m/s · {regimeOf(mean.Re)}
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <NumberSlider label={`${label}: Q`} unit="L/min" log min={10} max={6000} hardMin={0} value={Q * LPM} onChange={(v) => onChange(v / LPM)} />
      <p className="text-xs text-muted-foreground tabular-nums">
        {Number.isFinite(mean.Re) ? `Re = ${fmtSci(mean.Re)} · M = ${fmt(mean.M)} at the inlet` : "Beyond subsonic flow at the inlet"}
      </p>
    </div>
  );
}

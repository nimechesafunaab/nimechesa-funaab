"use client";

import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Readout } from "@/components/viz/KinematicsResults";
import { fmt } from "@/lib/format";
import { elementNames, elementSummary } from "@/lib/layout/kinematics";
import { exprProblem } from "@/lib/solvers/expr";
import { isThreeD, isUnsteady, loopIntegrals, velocity } from "@/lib/solvers/kinematics";
import { useKinematicsStore } from "@/store/kinematicsState";
import { useTracerSim } from "@/store/tracerSim";
import type { CustomField, FlowElement, KinematicsSystem, Marker } from "@/types/kinematics";
import { NumberSlider } from "./NumberSlider";

/** Editor for the selected flow, loop or marker; with nothing selected, the table itself. */
export function KinematicsProperties() {
  const system = useKinematicsStore((s) => s.system);
  const selection = useKinematicsStore((s) => s.selection);
  const tShown = useTracerSim((s) => s.tShown);
  const t = isUnsteady(system) ? tShown : 0;
  if (!selection) return <TableSettings />;

  if (selection.kind === "elements") {
    const el = system.elements.find((e) => e.id === selection.id);
    return el ? <ElementEditor el={el} system={system} /> : null;
  }
  if (selection.kind === "loops") {
    const i = system.loops.findIndex((l) => l.id === selection.id);
    const loop = system.loops[i];
    if (!loop) return null;
    const { update } = useKinematicsStore.getState();
    const r = loopIntegrals(system, loop, t);
    return (
      <div className="space-y-4">
        <h3 className="text-sm font-semibold">Loop {i + 1}</h3>
        <Row label="Shape">
          <Select value={loop.shape} onValueChange={(shape) => update("loops", loop.id, { shape: shape as typeof loop.shape, h: loop.w })}>
            <SelectTrigger size="sm" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="circle">Circle</SelectItem>
              <SelectItem value="rectangle">Rectangle</SelectItem>
            </SelectContent>
          </Select>
        </Row>
        <Position system={system} x={loop.x} y={loop.y} onChange={(p) => update("loops", loop.id, p)} />
        <NumberSlider label={loop.shape === "circle" ? "Diameter" : "Width"} min={0.1} max={span(system)} step={0.05} hardMin={0.01} value={loop.w} onChange={(w) => update("loops", loop.id, loop.shape === "circle" ? { w, h: w } : { w })} />
        {loop.shape === "rectangle" && <NumberSlider label="Height" min={0.1} max={span(system)} step={0.05} hardMin={0.01} value={loop.h} onChange={(h) => update("loops", loop.id, { h })} />}
        <Readout
          rows={[
            ["Circulation Γ = ∮V·ds", fmt(zero(r.circulation))],
            ["Enclosed vorticity ∬2ω dA", fmt(zero(r.enclosedVorticity))],
            ["Net outflow ∮V·n ds", fmt(zero(r.outflow))],
            ["Sources inside", fmt(zero(r.enclosedSources))],
          ]}
        />
        <p className="text-xs text-muted-foreground">Γ is measured anticlockwise. Stokes: the line integral equals the vorticity inside. Drag the loop, or its handle to resize.</p>
      </div>
    );
  }

  const m = system.markers.find((mm) => mm.id === selection.id);
  return m ? <MarkerEditor m={m} system={system} t={t} /> : null;
}

const zero = (v: number) => (Math.abs(v) < 1e-9 ? 0 : v);
const span = (s: KinematicsSystem) => Math.max(s.window.x1 - s.window.x0, s.window.y1 - s.window.y0);

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm font-medium">
      {label}
      {children}
    </div>
  );
}

function Position({ system, x, y, onChange }: { system: KinematicsSystem; x: number; y: number; onChange: (p: { x?: number; y?: number }) => void }) {
  const w = system.window;
  return (
    <>
      <NumberSlider label="x" min={w.x0} max={w.x1} step={0.05} value={x} onChange={(v) => onChange({ x: v })} />
      <NumberSlider label="y" min={w.y0} max={w.y1} step={0.05} value={y} onChange={(v) => onChange({ y: v })} />
    </>
  );
}

function ElementEditor({ el, system }: { el: FlowElement; system: KinematicsSystem }) {
  const update = (patch: Partial<FlowElement>) => useKinematicsStore.getState().update("elements", el.id, patch);
  const stream = system.elements.find((e) => e.kind === "uniform");
  const U = stream?.kind === "uniform" ? stream.U : 0;
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">{elementNames[el.kind]}</h3>
      {el.kind === "uniform" && (
        <>
          <NumberSlider label="Speed U" min={0} max={5} step={0.05} value={el.U} onChange={(v) => update({ U: v })} />
          <NumberSlider label="Direction α" unit="°" min={-180} max={180} step={1} value={el.angle} onChange={(v) => update({ angle: v })} />
        </>
      )}
      {el.kind === "source" && (
        <>
          <NumberSlider label="Strength q (negative: sink)" min={-20} max={20} step={0.1} value={el.q} onChange={(v) => update({ q: v })} />
          <Position system={system} x={el.x} y={el.y} onChange={update} />
        </>
      )}
      {el.kind === "vortex" && (
        <>
          <NumberSlider label="Circulation Γ (+ anticlockwise)" min={-30} max={30} step={0.1} value={el.gamma} onChange={(v) => update({ gamma: v })} />
          <NumberSlider label="Core radius a (0: free vortex)" min={0} max={span(system) / 4} step={0.05} hardMin={0} value={el.core} onChange={(v) => update({ core: Math.max(0, v) })} />
          <Position system={system} x={el.x} y={el.y} onChange={update} />
        </>
      )}
      {el.kind === "doublet" && (
        <>
          <NumberSlider label="Strength μ" min={0} max={60} step={0.1} value={el.mu} onChange={(v) => update({ mu: v })} />
          {U > 0 && (
            <NumberSlider
              label="Cylinder radius a = √(μ/2πU)"
              min={0.1}
              max={span(system) / 4}
              step={0.05}
              hardMin={0.01}
              value={Number(Math.sqrt(Math.max(el.mu, 0) / (2 * Math.PI * U)).toPrecision(4))}
              onChange={(a) => update({ mu: 2 * Math.PI * U * a * a })}
            />
          )}
          <NumberSlider label="Axis direction" unit="°" min={-180} max={180} step={1} value={el.angle} onChange={(v) => update({ angle: v })} />
          <Position system={system} x={el.x} y={el.y} onChange={update} />
        </>
      )}
      {el.kind === "forced" && (
        <>
          <NumberSlider label="Angular velocity ω (+ anticlockwise)" unit="rad/s" min={-3} max={3} step={0.05} value={el.omega} onChange={(v) => update({ omega: v })} />
          <Position system={system} x={el.x} y={el.y} onChange={update} />
        </>
      )}
      {el.kind === "shear" && <NumberSlider label="Shear rate k in u = ky" min={-2} max={2} step={0.05} value={el.k} onChange={(v) => update({ k: v })} />}
      {el.kind === "custom" && <FieldEditor field={el.field} onChange={(field) => update({ field })} />}

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4" checked={!!el.pulse} onChange={(e) => update({ pulse: e.target.checked ? { amplitude: 0.5, period: 4 } : undefined })} />
        Pulse the strength (unsteady flow)
      </label>
      {el.pulse && (
        <>
          <NumberSlider label="Pulse amplitude" unit="%" min={0} max={100} step={1} hardMin={0} value={el.pulse.amplitude * 100} onChange={(v) => update({ pulse: { ...el.pulse!, amplitude: Math.min(v, 100) / 100 } })} />
          <NumberSlider label="Pulse period" unit="s" min={0.5} max={20} step={0.1} hardMin={0.05} value={el.pulse.period} onChange={(v) => update({ pulse: { ...el.pulse!, period: v } })} />
        </>
      )}
      <p className="text-xs text-muted-foreground">{"x" in el ? "Drag it on the table." : "This flow acts everywhere on the table."}</p>
    </div>
  );
}

const givens: { value: CustomField["given"]; label: string }[] = [
  { value: "psi", label: "Stream function ψ(x, y, t)" },
  { value: "phi", label: "Velocity potential φ(x, y, z, t)" },
  { value: "velocity", label: "Velocity u, v, w (x, y, z, t)" },
];

function FieldEditor({ field, onChange }: { field: CustomField; onChange: (f: CustomField) => void }) {
  const change = (given: CustomField["given"]): CustomField => (given === "psi" ? { given, psi: "2xy" } : given === "phi" ? { given, phi: "5(x^2 - y^2)" } : { given, u: "x^2 y", v: "y^2 z", w: "-(2xyz + yz^2)" });
  const input = (label: string, value: string, set: (s: string) => void) => {
    const problem = exprProblem(value);
    return (
      <div key={label} className="space-y-1">
        <label className="flex items-center gap-2 text-sm font-medium">
          <span className="w-7 shrink-0 font-mono">{label} =</span>
          <Input className="h-8 font-mono" spellCheck={false} value={value} onChange={(e) => set(e.target.value)} aria-invalid={!!problem} />
        </label>
        {problem && <p className="text-xs text-destructive">{problem}</p>}
      </div>
    );
  };
  return (
    <div className="space-y-3">
      <Select value={field.given} onValueChange={(g) => onChange(change(g as CustomField["given"]))}>
        <SelectTrigger size="sm" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {givens.map((g) => (
            <SelectItem key={g.value} value={g.value}>
              {g.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {field.given === "psi" && input("ψ", field.psi, (psi) => onChange({ ...field, psi }))}
      {field.given === "phi" && input("φ", field.phi, (phi) => onChange({ ...field, phi }))}
      {field.given === "velocity" && (
        <>
          {input("u", field.u, (u) => onChange({ ...field, u }))}
          {input("v", field.v, (v) => onChange({ ...field, v }))}
          {input("w", field.w, (w) => onChange({ ...field, w }))}
        </>
      )}
      <p className="text-xs text-muted-foreground">Write it as in the textbook: 2xy, 5(x^2 − y^2), sin(x)e^(−y). Signs follow Bansal: u = −∂ψ/∂y, v = ∂ψ/∂x; u = −∂φ/∂x, v = −∂φ/∂y.</p>
    </div>
  );
}

function MarkerEditor({ m, system, t }: { m: Marker; system: KinematicsSystem; t: number }) {
  const update = (patch: Partial<Marker>) => useKinematicsStore.getState().update("markers", m.id, patch);
  const names = { element: "Dyed fluid square", wheel: "Floating paddle wheel", rake: "Dye rake", cube: "Control volume (continuity)" };
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">{names[m.kind]}</h3>
      <Position system={system} x={m.x} y={m.y} onChange={update} />
      <NumberSlider label={m.kind === "rake" ? "Length" : "Size"} min={0.05} max={span(system) / (m.kind === "rake" ? 1 : 3)} step={0.05} hardMin={0.01} value={m.size} onChange={(size) => update({ size })} />
      {m.kind === "cube" && <ContinuityCube m={m} system={system} t={t} />}
      <p className="text-xs text-muted-foreground">
        {m.kind === "element"
          ? "The square is carried by the flow: it translates, stretches (linear deformation), shears (angular deformation) and turns (rotation). The orange diagonal shows the turning."
          : m.kind === "wheel"
            ? "The wheel floats with the flow and turns at the local rotation ω. In a free vortex it circles the centre without turning."
            : m.kind === "rake"
              ? "Dye released steadily traces streaklines; a timeline shows how a line of fluid deforms. Tick “Stream/path lines” to compare."
              : "Mass flux ρV·A through each face of a small cube; continuity says the net outflow is zero."}
      </p>
    </div>
  );
}

/** Mass flow through the six faces of a cube of side a centred on the marker, in the plane z. */
function ContinuityCube({ m, system, t }: { m: Marker; system: KinematicsSystem; t: number }) {
  const a = m.size;
  const { rho } = system;
  const z = system.z;
  const V = (x: number, y: number, zz: number) => velocity(system, x, y, zz, t);
  const A = a * a;
  const faces: [string, number, number][] = [
    ["x faces", rho * V(m.x - a / 2, m.y, z)[0] * A, rho * V(m.x + a / 2, m.y, z)[0] * A],
    ["y faces", rho * V(m.x, m.y - a / 2, z)[1] * A, rho * V(m.x, m.y + a / 2, z)[1] * A],
    ["z faces", rho * V(m.x, m.y, z - a / 2)[2] * A, rho * V(m.x, m.y, z + a / 2)[2] * A],
  ];
  const net = faces.reduce((s, [, inn, out]) => s + out - inn, 0);
  const total = faces.reduce((s, [, inn, out]) => s + Math.abs(inn) + Math.abs(out), 0);
  return (
    <div className="space-y-2 text-sm">
      <table className="w-full text-right tabular-nums">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th className="text-left font-medium">ρV·A</th>
            <th className="font-medium">in (−side)</th>
            <th className="font-medium">out (+side)</th>
          </tr>
        </thead>
        <tbody>
          {faces.filter(([name]) => name !== "z faces" || isThreeD(system)).map(([name, inn, out]) => (
            <tr key={name}>
              <td className="text-left">{name}</td>
              <td>{fmt(zero(inn))}</td>
              <td>{fmt(zero(out))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Net outflow = {fmt(zero(net))} ({total > 0 ? fmt((100 * Math.abs(net)) / total, 2) : "0"}% of the flow through the faces). As the cube shrinks this tends to ρ(∂u/∂x + ∂v/∂y + ∂w/∂z)·a³.
      </p>
    </div>
  );
}

function TableSettings() {
  const system = useKinematicsStore((s) => s.system);
  const { setSystem, select } = useKinematicsStore.getState();
  const w = system.window;
  const edge = (key: keyof typeof w, label: string) => (
    <label className="flex items-center gap-1 text-sm">
      <span className="w-6 text-muted-foreground">{label}</span>
      <Input
        className="h-7 w-20 text-right font-mono"
        inputMode="decimal"
        defaultValue={w[key]}
        key={`${key}${w[key]}`}
        onBlur={(e) => {
          const v = Number(e.target.value);
          const next = { ...w, [key]: v };
          if (Number.isFinite(v) && next.x1 > next.x0 && next.y1 > next.y0) setSystem({ window: next });
        }}
      />
    </label>
  );
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">Flow table</h3>
      <div className="space-y-1.5">
        {system.elements.map((el) => (
          <button key={el.id} onClick={() => select({ kind: "elements", id: el.id })} className="flex w-full items-center justify-between gap-2 rounded-md border px-2 py-1 text-left text-sm hover:bg-muted">
            <span className="font-medium">{elementNames[el.kind]}</span>
            <span className="truncate font-mono text-xs text-muted-foreground">{elementSummary(el)}</span>
          </button>
        ))}
        {system.elements.length === 0 && <p className="text-sm text-muted-foreground">No flows yet: add one from the toolbar.</p>}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {edge("x0", "x₀")}
        {edge("x1", "x₁")}
        {edge("y0", "y₀")}
        {edge("y1", "y₁")}
      </div>
      {isThreeD(system) && <NumberSlider label="Plane shown: z" min={-5} max={5} step={0.1} value={system.z} onChange={(z) => setSystem({ z })} />}
      <NumberSlider label="Density ρ (for lift and mass flux)" unit="kg/m³" log min={0.5} max={2000} hardMin={0.001} value={system.rho} onChange={(rho) => setSystem({ rho })} />
      <p className="text-xs text-muted-foreground">Select a flow, loop or marker on the table to edit it. Click empty water to move the probe P.</p>
    </div>
  );
}

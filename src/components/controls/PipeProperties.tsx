"use client";

import { ArrowLeftRight, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VelocityProfile } from "@/components/viz/VelocityProfile";
import { fmt, fmtParam, fmtSci } from "@/lib/format";
import { fittings, fluids, pipeMaterials } from "@/lib/presets/fluids";
import { usePipeAnalysis, usePipeStore, type PipeCollection } from "@/store/pipeState";
import type { Id } from "@/types/pipe";
import { NumberSlider } from "./NumberSlider";

const kPa = (p: number | null) => (p === null ? "— (in the tank)" : `${fmt(p / 1000)} kPa`);

/** Editor for the selected node, pipe or pump; with nothing selected, the fluid. */
export function PipeProperties() {
  const system = usePipeStore((s) => s.system);
  const selection = usePipeStore((s) => s.selection);
  const update = usePipeStore((s) => s.update);
  const result = usePipeAnalysis();

  if (!selection) return <FluidSettings />;

  const labelField = (kind: PipeCollection, id: Id, label: string) => (
    <label className="flex items-center justify-between gap-2 text-sm font-medium">
      Label
      <Input className="h-7 w-24 text-right" maxLength={16} value={label} onChange={(e) => update(kind, id, { label: e.target.value })} />
    </label>
  );
  const readout = (rows: [string, string][]) => (
    <dl className="space-y-0.5 rounded-md border px-2 py-1.5 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-2">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="text-right font-medium tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );

  if (selection.kind === "nodes") {
    const n = system.nodes.find((it) => it.id === selection.id);
    if (!n) return null;
    const ends = result.ok
      ? system.pipes.flatMap((p, i) => {
          const r = result.pipes[i];
          if (p.a === n.id) return [[`p in pipe ${p.label}`, kPa(r.pressure[0])] as [string, string]];
          if (p.b === n.id) return [[`p in pipe ${p.label}`, kPa(r.pressure[1])] as [string, string]];
          return [];
        })
      : [];
    const kindName = { reservoir: "Reservoir (free surface)", outlet: "Outlet (free jet, p = 0)", junction: "Junction" }[n.kind];
    return (
      <div className="space-y-4">
        <h3 className="text-sm font-semibold">
          {kindName} {n.label}
        </h3>
        {labelField("nodes", n.id, n.label)}
        <NumberSlider label="Elevation z" unit="m" min={-20} max={120} step={0.5} value={n.z} onChange={(z) => update("nodes", n.id, { z })} />
        {n.kind === "junction" && (
          <NumberSlider
            label="Demand drawn off"
            unit="L/s"
            min={0}
            max={50}
            step={0.5}
            hardMin={0}
            value={n.demand * 1000}
            onChange={(v) => update("nodes", n.id, { demand: v / 1000 })}
          />
        )}
        {result.ok && readout([["Total head H", `${fmt(result.heads[n.id])} m`], ...ends])}
        <p className="text-xs text-muted-foreground">Drag nodes in the profile: up and down changes z.</p>
      </div>
    );
  }

  if (selection.kind === "pumps") {
    const p = system.pumps.find((it) => it.id === selection.id);
    if (!p) return null;
    const r = result.ok ? result.pumps.find((it) => it.id === p.id) : undefined;
    return (
      <div className="space-y-4">
        <h3 className="text-sm font-semibold">Pump {p.label}</h3>
        {labelField("pumps", p.id, p.label)}
        <NumberSlider label="Speed N/N_rated" min={0.3} max={1.5} step={0.01} hardMin={0.01} value={p.speed} onChange={(speed) => update("pumps", p.id, { speed })} />
        <NumberSlider label="Shut-off head H₀" unit="m" min={1} max={200} step={0.5} hardMin={0.1} value={p.H0} onChange={(H0) => update("pumps", p.id, { H0 })} />
        <NumberSlider label="Zero-head flow Q_max" unit="L/s" min={1} max={500} step={1} hardMin={0.1} value={p.Qmax * 1000} onChange={(v) => update("pumps", p.id, { Qmax: v / 1000 })} />
        <NumberSlider label="Best-efficiency flow" unit="L/s" min={1} max={500} step={1} hardMin={0.1} value={p.Qbep * 1000} onChange={(v) => update("pumps", p.id, { Qbep: v / 1000 })} />
        <NumberSlider label="Peak efficiency" unit="%" min={10} max={95} step={1} hardMin={1} value={p.etaMax * 100} onChange={(v) => update("pumps", p.id, { etaMax: Math.min(v, 100) / 100 })} />
        <button className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium hover:bg-muted" onClick={() => update("pumps", p.id, { a: p.b, b: p.a })}>
          <ArrowLeftRight className="size-3" /> Reverse direction
        </button>
        {r &&
          readout(
            r.closed
              ? [["Status", "shut (non-return valve)"]]
              : [
                  ["Flow Q", `${fmt(r.Q * 1000)} L/s`],
                  ["Head added", `${fmt(r.H)} m`],
                  ["Efficiency", `${fmt(r.eta * 100, 2)}%`],
                  ["Shaft power", `${fmt(r.power / 1000)} kW`],
                ],
          )}
      </div>
    );
  }

  const pipe = system.pipes.find((it) => it.id === selection.id);
  if (!pipe) return null;
  const r = result.ok ? result.pipes.find((it) => it.id === pipe.id) : undefined;
  const material = pipeMaterials.find((m) => m.roughness === pipe.roughness)?.name ?? "custom";
  const end = (id: Id) => system.nodes.find((n) => n.id === id)?.label ?? "?";
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">
        Pipe {pipe.label}: {end(pipe.a)} → {end(pipe.b)}
      </h3>
      {labelField("pipes", pipe.id, pipe.label)}
      <NumberSlider label="Length L" unit="m" log min={1} max={5000} hardMin={0} value={pipe.L} onChange={(L) => update("pipes", pipe.id, { L })} />
      <NumberSlider label="Diameter D" unit="mm" log min={10} max={1000} hardMin={1} value={pipe.D * 1000} onChange={(v) => update("pipes", pipe.id, { D: v / 1000 })} />
      <label className="flex items-center justify-between gap-2 text-sm font-medium">
        Material
        <Select value={material} onValueChange={(name) => update("pipes", pipe.id, { roughness: pipeMaterials.find((m) => m.name === name)!.roughness })}>
          <SelectTrigger size="sm" className="w-44">
            <SelectValue placeholder="Custom" />
          </SelectTrigger>
          <SelectContent>
            {pipeMaterials.map((m) => (
              <SelectItem key={m.name} value={m.name}>
                {m.name} (ε = {fmtParam(m.roughness * 1000)} mm)
              </SelectItem>
            ))}
            <SelectItem value="custom" disabled>
              Custom
            </SelectItem>
          </SelectContent>
        </Select>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4"
          checked={pipe.f !== undefined}
          onChange={(e) => update("pipes", pipe.id, { f: e.target.checked ? Number((r?.f && Number.isFinite(r.f) ? r.f : 0.02).toPrecision(2)) : undefined })}
        />
        Fixed friction factor (instead of Colebrook)
      </label>
      {pipe.f !== undefined && (
        <NumberSlider label="f" min={0} max={0.1} step={0.001} hardMin={0} value={pipe.f} onChange={(f) => update("pipes", pipe.id, { f })} />
      )}

      <div className="space-y-1.5">
        <div className="text-sm font-medium">Fittings (minor losses)</div>
        {pipe.minorLosses.map((m, i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <span className="flex-1 truncate">{m.name}</span>
            <span className="text-xs text-muted-foreground">K</span>
            <Input
              className="h-7 w-16 text-right"
              inputMode="decimal"
              value={m.K}
              onChange={(e) => {
                const K = Number(e.target.value);
                if (Number.isFinite(K) && K >= 0) update("pipes", pipe.id, { minorLosses: pipe.minorLosses.map((it, j) => (j === i ? { ...it, K } : it)) });
              }}
            />
            <button className="rounded p-0.5 hover:bg-muted" title="Remove" onClick={() => update("pipes", pipe.id, { minorLosses: pipe.minorLosses.filter((_, j) => j !== i) })}>
              <X className="size-3.5" />
            </button>
          </div>
        ))}
        <Select value="" onValueChange={(name) => update("pipes", pipe.id, { minorLosses: [...pipe.minorLosses, fittings.find((f) => f.name === name)!] })}>
          <SelectTrigger size="sm" className="w-full">
            <SelectValue placeholder="Add a fitting…" />
          </SelectTrigger>
          <SelectContent>
            {fittings.map((f) => (
              <SelectItem key={f.name} value={f.name}>
                {f.name} (K = {f.K})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">The exit loss (K = 1) into a tank or free jet is added automatically.</p>
      </div>

      {r && (
        <>
          {readout([
            ["Flow Q", `${fmt(Math.abs(r.Q) * 1000)} L/s ${r.Q >= 0 ? `(${end(pipe.a)} → ${end(pipe.b)})` : `(${end(pipe.b)} → ${end(pipe.a)})`}`],
            ["Velocity V", `${fmt(r.V)} m/s`],
            ["Reynolds number", `${fmtSci(r.Re)} (${r.regime})`],
            ["Friction factor f", fmt(r.f)],
            ["Friction loss h_f", `${fmt(r.hf)} m`],
            ["Minor losses h_m", `${fmt(r.hm)} m`],
            [`p at ${end(pipe.a)}`, kPa(r.pressure[0])],
            [`p at ${end(pipe.b)}`, kPa(r.pressure[1])],
          ])}
          <VelocityProfile flow={r} />
        </>
      )}
    </div>
  );
}

function FluidSettings() {
  const fluid = usePipeStore((s) => s.system.fluid);
  const setFluid = usePipeStore((s) => s.setFluid);
  const known = fluids.find((f) => f.rho === fluid.rho && f.mu === fluid.mu)?.name ?? "custom";
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">Fluid</h3>
      <Select value={known} onValueChange={(name) => setFluid(fluids.find((f) => f.name === name)!)}>
        <SelectTrigger size="sm" className="w-full">
          <SelectValue placeholder="Custom fluid" />
        </SelectTrigger>
        <SelectContent>
          {fluids.map((f) => (
            <SelectItem key={f.name} value={f.name}>
              {f.name}
            </SelectItem>
          ))}
          <SelectItem value="custom" disabled>
            Custom
          </SelectItem>
        </SelectContent>
      </Select>
      <NumberSlider label="Density ρ" unit="kg/m³" min={500} max={1500} step={1} hardMin={1} value={fluid.rho} onChange={(rho) => setFluid({ ...fluid, name: "Custom", rho })} />
      <NumberSlider
        label="Viscosity μ"
        unit="mPa·s"
        log
        min={0.1}
        max={2000}
        hardMin={0.001}
        value={fluid.mu * 1000}
        onChange={(v) => setFluid({ ...fluid, name: "Custom", mu: v / 1000 })}
      />
      <p className="text-xs text-muted-foreground">Click a node, pipe or pump to edit it. Raise the viscosity to see the flow turn laminar.</p>
    </div>
  );
}

"use client";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmt } from "@/lib/format";
import { snapStep } from "@/lib/layout/beam";
import { materials } from "@/lib/presets/materials";
import { sectionProps } from "@/lib/solvers/section";
import { useBeamStore, type BeamCollection } from "@/store/beamState";
import type { Id, SupportKind } from "@/types/beam";
import type { Section } from "@/types/section";
import { NumberSlider } from "./NumberSlider";

const defaultSections: Record<Section["kind"], Section> = {
  rect: { kind: "rect", b: 0.1, h: 0.2 },
  circle: { kind: "circle", d: 0.1 },
  ibeam: { kind: "ibeam", b: 0.1, h: 0.2, tf: 0.0085, tw: 0.0056 },
};
const sectionNames: Record<Section["kind"], string> = { rect: "Rectangle", circle: "Solid circle", ibeam: "I-section" };

/** Editor for the selected support or load; with nothing selected, the beam itself. */
export function BeamProperties() {
  const system = useBeamStore((s) => s.system);
  const selection = useBeamStore((s) => s.selection);
  const update = useBeamStore((s) => s.update);
  const L = system.length;
  const step = snapStep(L);

  if (!selection) return <BeamSettings />;

  const labelField = (kind: BeamCollection, id: Id, label: string) => (
    <label className="flex items-center justify-between gap-2 text-sm font-medium">
      Label
      <Input className="h-7 w-24 text-right" maxLength={16} value={label} onChange={(e) => update(kind, id, { label: e.target.value })} />
    </label>
  );
  const position = (kind: "supports" | "pointLoads" | "moments", id: Id, x: number) => (
    <NumberSlider
      label="Position x"
      unit="m"
      min={0}
      max={L}
      step={step}
      hardMin={0}
      value={x}
      onChange={(v) => update(kind, id, { x: Math.min(v, L) })}
    />
  );

  if (selection.kind === "supports") {
    const s = system.supports.find((it) => it.id === selection.id);
    if (!s) return null;
    return (
      <div className="space-y-4">
        <Heading>Support {s.label}</Heading>
        {labelField("supports", s.id, s.label)}
        <label className="flex items-center justify-between gap-2 text-sm font-medium">
          Type
          <Select value={s.kind} onValueChange={(kind) => update("supports", s.id, { kind: kind as SupportKind })}>
            <SelectTrigger size="sm" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pin">Pin (R)</SelectItem>
              <SelectItem value="roller">Roller (R)</SelectItem>
              <SelectItem value="fixed">Fixed (R and M)</SelectItem>
            </SelectContent>
          </Select>
        </label>
        {position("supports", s.id, s.x)}
      </div>
    );
  }

  if (selection.kind === "pointLoads") {
    const p = system.pointLoads.find((it) => it.id === selection.id);
    if (!p) return null;
    return (
      <div className="space-y-4">
        <Heading>Point load {p.label} (+ downward)</Heading>
        {labelField("pointLoads", p.id, p.label)}
        <NumberSlider label="Load P" unit="kN" min={-100} max={100} step={0.5} value={p.P / 1000} onChange={(v) => update("pointLoads", p.id, { P: v * 1000 })} />
        {position("pointLoads", p.id, p.x)}
      </div>
    );
  }

  if (selection.kind === "moments") {
    const m = system.moments.find((it) => it.id === selection.id);
    if (!m) return null;
    return (
      <div className="space-y-4">
        <Heading>Applied moment {m.label} (+ counter-clockwise)</Heading>
        {labelField("moments", m.id, m.label)}
        <NumberSlider label="Moment M" unit="kN·m" min={-100} max={100} step={0.5} value={m.M / 1000} onChange={(v) => update("moments", m.id, { M: v * 1000 })} />
        {position("moments", m.id, m.x)}
      </div>
    );
  }

  const d = system.distributed.find((it) => it.id === selection.id);
  if (!d) return null;
  return (
    <div className="space-y-4">
      <Heading>Distributed load {d.label} (+ downward)</Heading>
      {labelField("distributed", d.id, d.label)}
      <NumberSlider label="w at start" unit="kN/m" min={-50} max={50} step={0.5} value={d.w1 / 1000} onChange={(v) => update("distributed", d.id, { w1: v * 1000 })} />
      <NumberSlider label="w at end" unit="kN/m" min={-50} max={50} step={0.5} value={d.w2 / 1000} onChange={(v) => update("distributed", d.id, { w2: v * 1000 })} />
      <button
        className="rounded-md border px-2 py-0.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
        disabled={d.w1 === d.w2}
        onClick={() => update("distributed", d.id, { w2: d.w1 })}
      >
        Make uniform
      </button>
      <NumberSlider label="Start x₁" unit="m" min={0} max={L} step={step} hardMin={0} value={d.x1} onChange={(v) => update("distributed", d.id, { x1: Math.min(v, d.x2 - step) })} />
      <NumberSlider label="End x₂" unit="m" min={0} max={L} step={step} hardMin={0} value={d.x2} onChange={(v) => update("distributed", d.id, { x2: Math.min(Math.max(v, d.x1 + step), L) })} />
    </div>
  );
}

function BeamSettings() {
  const system = useBeamStore((s) => s.system);
  const setBeam = useBeamStore((s) => s.setBeam);
  const s = system.section;
  const props = sectionProps(s);
  const material = materials.find((m) => m.E === system.E && m.sigmaY === system.sigmaY)?.name ?? "custom";
  const mm = (label: string, value: number, onChange: (m: number) => void, max: number, min = 1) => (
    <NumberSlider label={label} unit="mm" min={min} max={max} step={1} hardMin={0.1} value={value * 1000} onChange={(v) => onChange(v / 1000)} />
  );

  return (
    <div className="space-y-4">
      <Heading>Beam</Heading>
      <NumberSlider label="Length L" unit="m" min={1} max={20} step={0.1} hardMin={0.1} value={system.length} onChange={(v) => setBeam({ length: v })} />

      <label className="flex items-center justify-between gap-2 text-sm font-medium">
        Material
        <Select
          value={material}
          onValueChange={(name) => {
            const m = materials.find((it) => it.name === name);
            if (m) setBeam({ E: m.E, sigmaY: m.sigmaY });
          }}
        >
          <SelectTrigger size="sm" className="w-44">
            <SelectValue placeholder="Custom" />
          </SelectTrigger>
          <SelectContent>
            {materials.map((m) => (
              <SelectItem key={m.name} value={m.name}>
                {m.name}
              </SelectItem>
            ))}
            <SelectItem value="custom" disabled>
              Custom
            </SelectItem>
          </SelectContent>
        </Select>
      </label>
      <NumberSlider label="Young's modulus E" unit="GPa" min={1} max={400} step={1} hardMin={0.001} value={system.E / 1e9} onChange={(v) => setBeam({ E: v * 1e9 })} />
      <NumberSlider label="Yield strength σy" unit="MPa" min={10} max={1500} step={5} hardMin={0.001} value={system.sigmaY / 1e6} onChange={(v) => setBeam({ sigmaY: v * 1e6 })} />

      <label className="flex items-center justify-between gap-2 text-sm font-medium">
        Cross-section
        <Select value={s.kind} onValueChange={(kind) => setBeam({ section: defaultSections[kind as Section["kind"]] })}>
          <SelectTrigger size="sm" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(sectionNames) as Section["kind"][]).map((kind) => (
              <SelectItem key={kind} value={kind}>
                {sectionNames[kind]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
      {s.kind === "rect" && (
        <>
          {mm("Width b", s.b, (b) => setBeam({ section: { ...s, b } }), 500)}
          {mm("Depth h", s.h, (h) => setBeam({ section: { ...s, h } }), 1000)}
        </>
      )}
      {s.kind === "circle" && mm("Diameter d", s.d, (d) => setBeam({ section: { ...s, d } }), 500)}
      {s.kind === "ibeam" && (
        <>
          {mm("Flange width b", s.b, (b) => setBeam({ section: { ...s, b, tw: Math.min(s.tw, b) } }), 500)}
          {mm("Depth h", s.h, (h) => setBeam({ section: { ...s, h, tf: Math.min(s.tf, h / 2 - 0.001) } }), 1000)}
          {mm("Flange thickness t_f", s.tf, (tf) => setBeam({ section: { ...s, tf: Math.min(tf, s.h / 2 - 0.001) } }), 50)}
          {mm("Web thickness t_w", s.tw, (tw) => setBeam({ section: { ...s, tw: Math.min(tw, s.b) } }), 30)}
        </>
      )}
      <p className="text-xs text-muted-foreground tabular-nums">
        I = {fmt(props.I * 1e6)} × 10⁶ mm⁴ · Z = {fmt(props.Z * 1e6)} × 10³ mm³ · A = {fmt(props.A * 1e6)} mm²
      </p>
      <p className="text-xs text-muted-foreground">Click a support or load to edit it. Drag them along the beam.</p>
    </div>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="text-sm font-semibold">{children}</h3>;
}

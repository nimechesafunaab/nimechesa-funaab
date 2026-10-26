"use client";

import { Input } from "@/components/ui/input";
import { fmt } from "@/lib/format";
import { useAnalysis, useVibrationStore, type Collection } from "@/store/vibrationState";
import type { Id, VibrationSystem } from "@/types/vibration";
import { NumberSlider } from "./NumberSlider";

const nodeName = (sys: VibrationSystem, id: Id) => sys.masses.find((m) => m.id === id)?.label ?? "wall";

/** Editor for whichever component is selected. */
export function VibrationProperties() {
  const system = useVibrationStore((s) => s.system);
  const selection = useVibrationStore((s) => s.selection);
  const update = useVibrationStore((s) => s.update);
  const { modal, mats } = useAnalysis();

  if (!selection) {
    return (
      <div className="space-y-2 text-sm text-muted-foreground">
        <p>Click a component to edit it, or drag masses and walls to rearrange.</p>
        <p className="text-xs">
          Shortcuts: <Kbd>Space</Kbd> play/pause · <Kbd>R</Kbd> restart · <Kbd>V</Kbd> 2D/3D · <Kbd>P</Kbd> present ·{" "}
          <Kbd>Del</Kbd> delete · <Kbd>Esc</Kbd> cancel
        </p>
      </div>
    );
  }

  const labelField = (kind: Collection, id: Id, label: string) => (
    <label className="flex items-center justify-between gap-2 text-sm font-medium">
      Label
      <Input
        className="h-7 w-24 text-right"
        maxLength={16}
        value={label}
        onChange={(e) => update(kind, id, { label: e.target.value })}
      />
    </label>
  );

  if (selection.kind === "masses") {
    const m = system.masses.find((it) => it.id === selection.id);
    if (!m) return null;
    return (
      <div className="space-y-4">
        <Heading>Mass {m.label}</Heading>
        {labelField("masses", m.id, m.label)}
        <NumberSlider
          label="Mass m"
          unit="kg"
          log
          min={0.1}
          max={100}
          hardMin={0.001}
          value={m.m}
          onChange={(v) => update("masses", m.id, { m: v })}
        />
        <NumberSlider
          label="Initial displacement x₀"
          unit="mm"
          min={-200}
          max={200}
          step={1}
          value={m.x0 * 1000}
          onChange={(v) => update("masses", m.id, { x0: v / 1000 })}
        />
        <NumberSlider
          label="Initial velocity v₀"
          unit="m/s"
          min={-2}
          max={2}
          step={0.01}
          value={m.v0}
          onChange={(v) => update("masses", m.id, { v0: v })}
        />
        <p className="text-xs text-muted-foreground">Initial conditions apply when the run restarts (R).</p>
      </div>
    );
  }

  if (selection.kind === "springs") {
    const s = system.springs.find((it) => it.id === selection.id);
    if (!s) return null;
    return (
      <div className="space-y-4">
        <Heading>
          Spring {s.label}: {nodeName(system, s.a)} ↔ {nodeName(system, s.b)}
        </Heading>
        {labelField("springs", s.id, s.label)}
        <NumberSlider
          label="Stiffness k"
          unit="N/m"
          log
          min={1}
          max={100000}
          hardMin={0}
          value={s.k}
          onChange={(v) => update("springs", s.id, { k: v })}
        />
      </div>
    );
  }

  if (selection.kind === "dampers") {
    const d = system.dampers.find((it) => it.id === selection.id);
    if (!d) return null;
    // For a single mass, show the critical damping the slider is measured against.
    const cc = system.masses.length === 1 ? 2 * Math.sqrt(mats.K[0][0] * mats.M[0][0]) : null;
    return (
      <div className="space-y-4">
        <Heading>
          Damper {d.label}: {nodeName(system, d.a)} ↔ {nodeName(system, d.b)}
        </Heading>
        {labelField("dampers", d.id, d.label)}
        <NumberSlider
          label="Damping c"
          unit="N·s/m"
          min={0}
          max={200}
          step={0.5}
          hardMin={0}
          value={d.c}
          onChange={(v) => update("dampers", d.id, { c: v })}
        />
        {cc !== null && cc > 0 && (
          <p className="text-xs text-muted-foreground">
            Critical damping c<sub>c</sub> = 2√(km) = {fmt(cc)} N·s/m, so ζ = {fmt(mats.C[0][0] / cc)}
          </p>
        )}
      </div>
    );
  }

  if (selection.kind === "forces") {
    const f = system.forces.find((it) => it.id === selection.id);
    if (!f) return null;
    const elastic = modal.modes.filter((md) => md.omega > 0);
    const wMax = Math.max(10, f.omega, ...elastic.map((md) => md.omega));
    return (
      <div className="space-y-4">
        <Heading>
          Force {f.label} on {nodeName(system, f.massId)}: F = F₀ sin ωt
        </Heading>
        {labelField("forces", f.id, f.label)}
        <NumberSlider
          label="Amplitude F₀"
          unit="N"
          min={-20}
          max={20}
          step={0.1}
          value={f.F0}
          onChange={(v) => update("forces", f.id, { F0: v })}
        />
        <NumberSlider
          label="Frequency ω"
          unit="rad/s"
          min={0}
          max={Math.ceil(wMax * 2)}
          step={0.01}
          hardMin={0}
          value={f.omega}
          onChange={(v) => update("forces", f.id, { omega: v })}
        />
        {elastic.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs text-muted-foreground">
              r = ω/ω₁ = {fmt(f.omega / elastic[0].omega)} · Drive at a natural frequency:
            </div>
            <div className="flex flex-wrap gap-1">
              {elastic.map((md, i) => (
                <button
                  key={i}
                  onClick={() => update("forces", f.id, { omega: Number(md.omega.toPrecision(6)) })}
                  className="rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums hover:bg-muted"
                >
                  ω{i + 1} = {fmt(md.omega)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Heading>Wall</Heading>
      <p className="text-sm text-muted-foreground">Fixed support (x = 0). Drag it to rearrange the drawing.</p>
    </div>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="text-sm font-semibold">{children}</h3>;
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border bg-muted px-1 font-mono text-[0.7rem]">{children}</kbd>;
}

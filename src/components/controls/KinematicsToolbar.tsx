"use client";

import { Droplets, Layers, Pause, Play, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmt } from "@/lib/format";
import { elementNames } from "@/lib/layout/kinematics";
import { useKinematicsStore, type Layer } from "@/store/kinematicsState";
import { useTracerSim } from "@/store/tracerSim";
import type { ElementKind, MarkerKind } from "@/types/kinematics";

const kinds: ElementKind[] = ["uniform", "source", "vortex", "doublet", "forced", "shear", "custom"];
const markers: [MarkerKind, string][] = [
  ["element", "Dyed fluid square"],
  ["wheel", "Floating paddle wheel"],
  ["rake", "Dye rake"],
  ["cube", "Control volume (continuity)"],
];
const speeds = [1, 0.5, 0.25, 0.1];
const layerNames: [Layer, string][] = [
  ["streamlines", "Streamlines ψ"],
  ["equipotentials", "Equipotentials φ"],
  ["rotation", "Rotation map"],
  ["vectors", "Velocity arrows"],
  ["tracers", "Tracers"],
  ["traces", "Stream / path lines"],
];

/** One compact row: add things, delete, run the table, choose the layers drawn. */
export function KinematicsToolbar() {
  const selection = useKinematicsStore((s) => s.selection);
  const playing = useKinematicsStore((s) => s.playing);
  const timeScale = useKinematicsStore((s) => s.timeScale);
  const t = useTracerSim((s) => s.tShown);
  const store = useKinematicsStore.getState();

  // "flow:vortex", "loop:circle", "marker:wheel"
  const add = (value: string) => {
    const [what, kind] = value.split(":");
    if (what === "flow") store.addElement(kind as ElementKind);
    else if (what === "loop") store.addLoop(kind as "circle" | "rectangle");
    else store.addMarker(kind as MarkerKind);
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Select value="" onValueChange={add}>
        <SelectTrigger size="sm" className="w-32">
          <SelectValue placeholder="Add…" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Flows (superposed)</SelectLabel>
            {kinds.map((k) => (
              <SelectItem key={k} value={`flow:${k}`}>
                {elementNames[k]}
              </SelectItem>
            ))}
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel>Loops: circulation and outflow</SelectLabel>
            <SelectItem value="loop:circle">Circular loop</SelectItem>
            <SelectItem value="loop:rectangle">Rectangular loop</SelectItem>
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel>Markers</SelectLabel>
            {markers.map(([k, name]) => (
              <SelectItem key={k} value={`marker:${k}`}>
                {name}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Button variant="ghost" size="sm" disabled={!selection} onClick={() => selection && store.remove(selection.kind, selection.id)} title="Delete selected (Del)">
        <Trash2 /> Delete
      </Button>

      <div className="ml-auto flex flex-wrap items-center gap-1.5">
        <Button variant="outline" size="sm" onClick={store.releaseTimeline} title="Release a line of dye along each rake (D)">
          <Droplets /> Timeline
        </Button>
        <Button variant="outline" size="sm" onClick={() => store.setPlaying(!playing)} title="Play or pause (Space)">
          {playing ? <Pause /> : <Play />} {playing ? "Pause" : "Play"}
        </Button>
        <Button variant="ghost" size="sm" onClick={store.restart} title="Restart the clock and re-seed the tracers (R)" aria-label="Restart">
          <RotateCcw />
        </Button>
        <span className="w-20 text-right text-sm whitespace-nowrap tabular-nums text-muted-foreground">t = {fmt(t, 3)} s</span>
        <Select value={String(timeScale)} onValueChange={(v) => store.setTimeScale(Number(v))}>
          <SelectTrigger size="sm" className="w-28" title="Slow motion">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {speeds.map((s) => (
              <SelectItem key={s} value={String(s)}>
                {s === 1 ? "Real time" : `${s}× speed`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <LayerMenu />
      </div>
    </div>
  );
}

/** What the table draws: a small pop-over of checkboxes. */
function LayerMenu() {
  const layers = useKinematicsStore((s) => s.layers);
  const viewMode = useKinematicsStore((s) => s.viewMode);
  const psiSurface = useKinematicsStore((s) => s.psiSurface);
  const store = useKinematicsStore.getState();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const check = (label: string, on: boolean, set: (on: boolean) => void) => (
    <label key={label} className="flex items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-muted">
      <input type="checkbox" className="size-4" checked={on} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  );

  return (
    <div ref={box} className="relative">
      <Button variant="outline" size="sm" onClick={() => setOpen(!open)} aria-expanded={open} title="Choose what is drawn">
        <Layers /> Layers
      </Button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-56 rounded-md border bg-popover p-1.5 text-popover-foreground shadow-md">
          {layerNames.map(([layer, name]) => check(name, layers[layer], (on) => store.setLayer(layer, on)))}
          {viewMode === "3d" && check("ψ surface (3D)", psiSurface, store.setPsiSurface)}
        </div>
      )}
    </div>
  );
}

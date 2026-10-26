"use client";

import { Cylinder, Droplets, Fan, Pause, Play, RotateCcw, Syringe, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmt } from "@/lib/format";
import { pipeLength, solveFlowTypes } from "@/lib/solvers/flowTypes";
import { cn } from "@/lib/utils";
import { useDyeSim } from "@/store/dyeSim";
import { useFlowTypesStore } from "@/store/flowTypesState";

const speeds = [1, 0.5, 0.25, 0.1, 0.01, 0.005, 0.001];
const speedName = (s: number) => (s === 1 ? "Real time" : s >= 0.1 ? `${s}× speed` : `1/${Math.round(1 / s)} speed`);

/** Add pipe sections, dye needles and paddle wheels; run, slow down or restart the apparatus. */
export function FlowTypesToolbar() {
  const selection = useFlowTypesStore((s) => s.selection);
  const sections = useFlowTypesStore((s) => s.system.sections.length);
  const playing = useFlowTypesStore((s) => s.playing);
  const timeScale = useFlowTypesStore((s) => s.timeScale);
  const velocity = useFlowTypesStore((s) => s.velocity);
  const showProfiles = useFlowTypesStore((s) => s.showProfiles);
  const viewMode = useFlowTypesStore((s) => s.viewMode);
  const t = useDyeSim((s) => s.tShown);
  const system = useFlowTypesStore((s) => s.system);
  const store = useFlowTypesStore.getState();
  const canDelete = selection && !(selection.kind === "sections" && sections === 1);
  // Dye that crosses the pipe in under a second is a blur: suggest slow motion.
  const sol = solveFlowTypes(system, t);
  const tooFast = sol.ok && pipeLength(system) / Math.max(sol.inlet.V, 1e-9) / timeScale < 1.5;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button variant="outline" size="sm" onClick={() => store.add("sections")} title="Add a length of pipe at the outlet">
        <Cylinder /> Section
      </Button>
      <Button variant="outline" size="sm" onClick={() => store.add("injectors")}>
        <Syringe /> Dye needle
      </Button>
      <Button variant="outline" size="sm" onClick={() => store.add("meters")} title="Paddle wheel: turns at half the local vorticity">
        <Fan /> Paddle wheel
      </Button>
      <Button variant="ghost" size="sm" disabled={!canDelete} onClick={() => selection && store.remove(selection.kind, selection.id)} title="Delete selected (Del)">
        <Trash2 /> Delete
      </Button>

      <div className="ml-auto flex flex-wrap items-center gap-1.5">
        <Button variant="outline" size="sm" onClick={store.releaseDyeLine} title="Release a line of dye across the pipe (D)">
          <Droplets /> Dye line
        </Button>
        <Button variant="outline" size="sm" onClick={() => store.setPlaying(!playing)} title="Play or pause (Space)">
          {playing ? <Pause /> : <Play />} {playing ? "Pause" : "Play"}
        </Button>
        <Button variant="ghost" size="sm" onClick={store.restart} title="Clear the dye and restart the clock (R)">
          <RotateCcw /> Restart
        </Button>
        <span className="w-20 text-right text-sm whitespace-nowrap tabular-nums text-muted-foreground">t = {fmt(t, 3)} s</span>
        <Select value={String(timeScale)} onValueChange={(v) => store.setTimeScale(Number(v))}>
          <SelectTrigger size="sm" className={cn("w-32", tooFast && "border-destructive")} title={tooFast ? "The dye crosses the pipe too fast to follow: slow the clock down" : "Slow motion"}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {speeds.map((s) => (
              <SelectItem key={s} value={String(s)}>
                {speedName(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {viewMode === "2d" && (
          <Segmented
            value={velocity}
            options={[
              { value: "1d", label: "1D: V" },
              { value: "2d", label: "2D: u(r)" },
            ]}
            onChange={(v) => store.setVelocity(v as "1d" | "2d")}
            title="Velocity drawn as the mean V or as the profile u(r)"
          />
        )}
        <label className="inline-flex items-center gap-1.5 text-sm">
          <input type="checkbox" className="size-4" checked={showProfiles} onChange={(e) => store.setShowProfiles(e.target.checked)} />
          Profiles
        </label>
      </div>
    </div>
  );
}

function Segmented({ value, options, onChange, title }: { value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; title: string }) {
  return (
    <div className="inline-flex rounded-md border p-0.5" role="radiogroup" aria-label={title} title={title}>
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("rounded px-2 py-0.5 text-xs font-medium tabular-nums", value === o.value ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { CycleProperties } from "@/components/controls/CycleProperties";
import { CycleToolbar } from "@/components/controls/CycleToolbar";
import { FormulaPanel } from "@/components/shared/FormulaPanel";
import { PresentationMode } from "@/components/shared/PresentationMode";
import { SceneSaveLoad } from "@/components/shared/SceneSaveLoad";
import { ViewToggle } from "@/components/shared/ViewToggle";
import { Workspace } from "@/components/shared/workspace/Workspace";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CycleDiagram } from "@/components/viz/CycleDiagram";
import { CycleResults } from "@/components/viz/CycleResults";
import { CycleSchematic2D } from "@/components/viz/CycleSchematic2D";
import { useAnimationLoop } from "@/hooks/useAnimationLoop";
import { cycleFormulas } from "@/lib/formulas/cycle";
import { cyclePresets } from "@/lib/presets/cycle";
import { cycleSystemSchema } from "@/lib/schemas/cycle";
import { isTyping } from "@/lib/utils";
import { tickCycle, useCycleAnalysis, useCycleStore } from "@/store/cycleState";

const Cycle3D = dynamic(() => import("@/components/viz/Cycle3D").then((m) => m.Cycle3D), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted-foreground">Loading 3D view…</div>,
});

export function CycleSandbox() {
  useAnimationLoop(tickCycle);
  useShortcuts();
  const system = useCycleStore((s) => s.system);
  const viewMode = useCycleStore((s) => s.viewMode);
  const presetId = useCycleStore((s) => s.presetId);
  const { setViewMode, loadPreset, loadSystem } = useCycleStore.getState();
  const result = useCycleAnalysis();
  const preset = cyclePresets.find((p) => p.id === presetId);

  return (
    <Workspace
      course={{ name: "Applied Thermodynamics", href: "/lab/applied-thermodynamics" }}
      title="Thermodynamic cycles"
      description={preset?.description}
      actions={
        <>
          <Select value={presetId ?? ""} onValueChange={loadPreset}>
            <SelectTrigger size="sm" className="w-56 xl:w-64">
              <SelectValue placeholder="Custom cycle (load a preset…)" />
            </SelectTrigger>
            <SelectContent>
              {cyclePresets.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ViewToggle value={viewMode} onChange={setViewMode} />
          <SceneSaveLoad module="cycle" getSystem={() => useCycleStore.getState().system} schema={cycleSystemSchema} onLoad={loadSystem} />
          <PresentationMode />
        </>
      }
      toolbar={<CycleToolbar />}
      canvas={viewMode === "2d" ? <CycleSchematic2D /> : <Cycle3D />}
      tray={[
        { title: "T–s diagram", content: <div className="h-60"><CycleDiagram chart="Ts" /></div> },
        { title: "P–v diagram", content: <div className="h-60"><CycleDiagram chart="Pv" /></div> },
      ]}
      trayNote="Red: heat added · blue: heat rejected · grey: adiabatic · dashed: irreversible. The shaded area is the net work."
      inspector={[
        { id: "properties", label: "Properties", content: <CycleProperties /> },
        { id: "results", label: "Results", content: <CycleResults /> },
        { id: "formulas", label: "Formulas", content: <FormulaPanel formulas={cycleFormulas(system, result)} /> },
      ]}
    />
  );
}

// Space play/pause · V view · Del delete process · Esc deselect. Capture phase, so an Esc used here
// does not also exit presentation mode.
function useShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const s = useCycleStore.getState();
      if (e.key === " ") {
        e.preventDefault();
        s.setPlaying(!s.playing);
      } else if (e.key === "v" || e.key === "V") s.setViewMode(s.viewMode === "2d" ? "3d" : "2d");
      else if ((e.key === "Delete" || e.key === "Backspace") && s.selection?.kind === "process") {
        e.preventDefault();
        s.removeProcess(s.selection.id);
      } else if (e.key === "Escape" && s.selection) {
        e.preventDefault();
        s.select(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " " && !isTyping(e.target)) e.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("keyup", onKeyUp, { capture: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("keyup", onKeyUp, { capture: true });
    };
  }, []);
}

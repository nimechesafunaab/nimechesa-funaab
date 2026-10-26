"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { PipeProperties } from "@/components/controls/PipeProperties";
import { PipeToolbar } from "@/components/controls/PipeToolbar";
import { FormulaPanel } from "@/components/shared/FormulaPanel";
import { PresentationMode } from "@/components/shared/PresentationMode";
import { SceneSaveLoad } from "@/components/shared/SceneSaveLoad";
import { ViewToggle } from "@/components/shared/ViewToggle";
import { Workspace } from "@/components/shared/workspace/Workspace";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MoodyChart } from "@/components/viz/MoodyChart";
import { Pipe2D } from "@/components/viz/Pipe2D";
import { PipeResults } from "@/components/viz/PipeResults";
import { PumpCurveChart } from "@/components/viz/PumpCurveChart";
import { pipeFormulas } from "@/lib/formulas/pipe";
import { pipePresets } from "@/lib/presets/pipe";
import { pipeSystemSchema } from "@/lib/schemas/pipe";
import { isTyping } from "@/lib/utils";
import { usePipeAnalysis, usePipeStore } from "@/store/pipeState";

const Pipe3D = dynamic(() => import("@/components/viz/Pipe3D").then((m) => m.Pipe3D), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted-foreground">Loading 3D view…</div>,
});

export function PipeSandbox() {
  useShortcuts();
  const system = usePipeStore((s) => s.system);
  const viewMode = usePipeStore((s) => s.viewMode);
  const presetId = usePipeStore((s) => s.presetId);
  const selection = usePipeStore((s) => s.selection);
  const { setViewMode, loadPreset, loadSystem } = usePipeStore.getState();
  const result = usePipeAnalysis();
  const preset = pipePresets.find((p) => p.id === presetId);
  const formulas = pipeFormulas(system, result, {
    pipeId: selection?.kind === "pipes" ? selection.id : undefined,
    pumpId: selection?.kind === "pumps" ? selection.id : undefined,
    junctionId: selection?.kind === "nodes" ? selection.id : undefined,
  });

  return (
    <Workspace
      course={{ name: "Fluid Mechanics", href: "/lab/fluid-mechanics" }}
      title="Pipe systems"
      description={preset?.description}
      actions={
        <>
          <Select value={presetId ?? ""} onValueChange={loadPreset}>
            <SelectTrigger size="sm" className="w-56 xl:w-64">
              <SelectValue placeholder="Custom system (load a preset…)" />
            </SelectTrigger>
            <SelectContent>
              {pipePresets.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ViewToggle value={viewMode} onChange={setViewMode} />
          <SceneSaveLoad module="pipe" getSystem={() => usePipeStore.getState().system} schema={pipeSystemSchema} onLoad={loadSystem} />
          <PresentationMode />
        </>
      }
      toolbar={<PipeToolbar />}
      canvas={viewMode === "2d" ? <Pipe2D /> : <Pipe3D />}
      tray={[
        { title: "Pump and system curves", content: <div className="h-56"><PumpCurveChart /></div> },
        { title: "Moody chart", content: <div className="h-56"><MoodyChart /></div> },
      ]}
      inspector={[
        { id: "properties", label: "Properties", content: <PipeProperties /> },
        { id: "results", label: "Results", content: <PipeResults /> },
        { id: "formulas", label: "Formulas", content: <FormulaPanel formulas={formulas} /> },
      ]}
    />
  );
}

// V view · Del delete · Esc cancel tool / deselect. Capture phase, so an Esc used here does not also exit presentation.
function useShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const s = usePipeStore.getState();
      if (e.key === "v" || e.key === "V") s.setViewMode(s.viewMode === "2d" ? "3d" : "2d");
      else if ((e.key === "Delete" || e.key === "Backspace") && s.selection) {
        e.preventDefault();
        s.remove(s.selection.kind, s.selection.id);
      } else if (e.key === "Escape" && (s.tool || s.selection)) {
        e.preventDefault();
        if (s.tool) s.cancelTool();
        else s.select(null);
      }
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, []);
}

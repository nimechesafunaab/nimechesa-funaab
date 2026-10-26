"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { FlowTypesProperties } from "@/components/controls/FlowTypesProperties";
import { FlowTypesToolbar } from "@/components/controls/FlowTypesToolbar";
import { FormulaPanel } from "@/components/shared/FormulaPanel";
import { PresentationMode } from "@/components/shared/PresentationMode";
import { SceneSaveLoad } from "@/components/shared/SceneSaveLoad";
import { ViewToggle } from "@/components/shared/ViewToggle";
import { Workspace } from "@/components/shared/workspace/Workspace";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FlowBadges } from "@/components/viz/FlowBadges";
import { FlowTypes2D } from "@/components/viz/FlowTypes2D";
import { FlowTypesResults } from "@/components/viz/FlowTypesResults";
import { useAnimationLoop } from "@/hooks/useAnimationLoop";
import { flowTypesFormulas } from "@/lib/formulas/flowTypes";
import { flowTypesPresets } from "@/lib/presets/flowTypes";
import { flowTypesSystemSchema } from "@/lib/schemas/flowTypes";
import { classifyFlow, solveFlowTypes } from "@/lib/solvers/flowTypes";
import { isTyping } from "@/lib/utils";
import { tickDye, useDyeSim } from "@/store/dyeSim";
import { useFlowTypesStore } from "@/store/flowTypesState";

const FlowTypes3D = dynamic(() => import("@/components/viz/FlowTypes3D").then((m) => m.FlowTypes3D), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted-foreground">Loading 3D view…</div>,
});

export function FlowTypesSandbox() {
  useAnimationLoop(tickDye);
  useShortcuts();
  const system = useFlowTypesStore((s) => s.system);
  const viewMode = useFlowTypesStore((s) => s.viewMode);
  const presetId = useFlowTypesStore((s) => s.presetId);
  const selection = useFlowTypesStore((s) => s.selection);
  const t = useDyeSim((s) => s.tShown);
  const { setViewMode, loadPreset, loadSystem } = useFlowTypesStore.getState();
  const preset = flowTypesPresets.find((p) => p.id === presetId);
  const formulas = flowTypesFormulas(system, solveFlowTypes(system, t), {
    meterId: selection?.kind === "meters" ? selection.id : undefined,
    sectionId: selection?.kind === "sections" ? selection.id : undefined,
  });

  return (
    <Workspace
      course={{ name: "Fluid Mechanics", href: "/lab/fluid-mechanics" }}
      title="Types of flow"
      description={preset?.description}
      actions={
        <>
          <Select value={presetId ?? ""} onValueChange={loadPreset}>
            <SelectTrigger size="sm" className="w-56 xl:w-64">
              <SelectValue placeholder="Custom apparatus (load a preset…)" />
            </SelectTrigger>
            <SelectContent>
              {flowTypesPresets.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ViewToggle value={viewMode} onChange={setViewMode} />
          <SceneSaveLoad module="flow-types" getSystem={() => useFlowTypesStore.getState().system} schema={flowTypesSystemSchema} onLoad={loadSystem} />
          <PresentationMode />
        </>
      }
      toolbar={<FlowTypesToolbar />}
      canvas={viewMode === "2d" ? <FlowTypes2D /> : <FlowTypes3D />}
      tray={[
        { title: "What type of flow is this?", content: <TypeBadges /> },
      ]}
      inspector={[
        { id: "properties", label: "Properties", content: <FlowTypesProperties /> },
        { id: "results", label: "Results", content: <FlowTypesResults /> },
        { id: "formulas", label: "Formulas", content: <FormulaPanel formulas={formulas} /> },
      ]}
    />
  );
}

function TypeBadges() {
  const system = useFlowTypesStore((s) => s.system);
  const view = useFlowTypesStore((s) => (s.viewMode === "3d" ? "3d" : s.velocity));
  const t = useDyeSim((s) => s.tShown);
  const sol = solveFlowTypes(system, t);
  if (!sol.ok) return <p className="text-sm font-medium text-destructive">{sol.message}</p>;
  return <FlowBadges classes={classifyFlow(system, sol, view)} />;
}

// V view · Space play/pause · R restart · D dye line · Del delete · Esc deselect. Capture phase, so an
// Esc used here does not also exit presentation.
function useShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const s = useFlowTypesStore.getState();
      const key = e.key.toLowerCase();
      if (key === "v") s.setViewMode(s.viewMode === "2d" ? "3d" : "2d");
      else if (key === " ") {
        e.preventDefault();
        s.setPlaying(!s.playing);
      } else if (key === "r") s.restart();
      else if (key === "d") s.releaseDyeLine();
      else if ((e.key === "Delete" || e.key === "Backspace") && s.selection) {
        e.preventDefault();
        s.remove(s.selection.kind, s.selection.id);
      } else if (e.key === "Escape" && s.selection) {
        e.preventDefault();
        s.select(null);
      }
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, []);
}

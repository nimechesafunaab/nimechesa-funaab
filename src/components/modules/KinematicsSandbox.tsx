"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { KinematicsProperties } from "@/components/controls/KinematicsProperties";
import { KinematicsToolbar } from "@/components/controls/KinematicsToolbar";
import { FormulaPanel } from "@/components/shared/FormulaPanel";
import { PresentationMode } from "@/components/shared/PresentationMode";
import { SceneSaveLoad } from "@/components/shared/SceneSaveLoad";
import { ViewToggle } from "@/components/shared/ViewToggle";
import { Workspace } from "@/components/shared/workspace/Workspace";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FlowBadges } from "@/components/viz/FlowBadges";
import { Kinematics2D } from "@/components/viz/Kinematics2D";
import { KinematicsResults } from "@/components/viz/KinematicsResults";
import { useAnimationLoop } from "@/hooks/useAnimationLoop";
import { kinematicsFormulas } from "@/lib/formulas/kinematics";
import { kinematicsPresets } from "@/lib/presets/kinematics";
import { kinematicsSystemSchema } from "@/lib/schemas/kinematics";
import { isUnsteady } from "@/lib/solvers/kinematics";
import { isTyping } from "@/lib/utils";
import { analyzeKinematics, useKinematicsStore } from "@/store/kinematicsState";
import { tickTracers, useTracerSim } from "@/store/tracerSim";

const Kinematics3D = dynamic(() => import("@/components/viz/Kinematics3D").then((m) => m.Kinematics3D), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted-foreground">Loading 3D view…</div>,
});

export function KinematicsSandbox() {
  useAnimationLoop(tickTracers);
  useShortcuts();
  const system = useKinematicsStore((s) => s.system);
  const viewMode = useKinematicsStore((s) => s.viewMode);
  const presetId = useKinematicsStore((s) => s.presetId);
  const probe = useKinematicsStore((s) => s.probe);
  const selection = useKinematicsStore((s) => s.selection);
  const tShown = useTracerSim((s) => s.tShown);
  const t = isUnsteady(system) ? tShown : 0;
  const { setViewMode, loadPreset, loadSystem } = useKinematicsStore.getState();
  const preset = kinematicsPresets.find((p) => p.id === presetId);
  const formulas = kinematicsFormulas(system, t, { probe, loopId: selection?.kind === "loops" ? selection.id : undefined });
  const { classes } = analyzeKinematics(system, t);

  return (
    <Workspace
      course={{ name: "Fluid Mechanics", href: "/lab/fluid-mechanics" }}
      title="Flow kinematics"
      description={preset?.description}
      actions={
        <>
          <Select value={presetId ?? ""} onValueChange={loadPreset}>
            <SelectTrigger size="sm" className="w-56 xl:w-64">
              <SelectValue placeholder="Custom flow (load a preset…)" />
            </SelectTrigger>
            <SelectContent>
              {kinematicsPresets.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ViewToggle value={viewMode} onChange={setViewMode} />
          <SceneSaveLoad module="kinematics" getSystem={() => useKinematicsStore.getState().system} schema={kinematicsSystemSchema} onLoad={loadSystem} />
          <PresentationMode />
        </>
      }
      toolbar={<KinematicsToolbar />}
      canvas={viewMode === "2d" ? <Kinematics2D /> : <Kinematics3D />}
      tray={classes.length > 0 ? [{ title: "What kind of flow is this?", content: <FlowBadges classes={classes} /> }] : undefined}
      inspector={[
        { id: "properties", label: "Properties", content: <KinematicsProperties /> },
        { id: "results", label: "At P", content: <KinematicsResults /> },
        { id: "formulas", label: "Formulas", content: <FormulaPanel formulas={formulas} /> },
      ]}
    />
  );
}

// V view · Space play/pause · R restart · D timeline · Del delete · Esc deselect. Capture phase, so an
// Esc used here does not also exit presentation.
function useShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const s = useKinematicsStore.getState();
      const key = e.key.toLowerCase();
      if (key === "v") s.setViewMode(s.viewMode === "2d" ? "3d" : "2d");
      else if (key === " ") {
        e.preventDefault();
        s.setPlaying(!s.playing);
      } else if (key === "r") s.restart();
      else if (key === "d") s.releaseTimeline();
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

"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { BeamProperties } from "@/components/controls/BeamProperties";
import { BeamToolbar } from "@/components/controls/BeamToolbar";
import { FormulaPanel } from "@/components/shared/FormulaPanel";
import { PresentationMode } from "@/components/shared/PresentationMode";
import { SceneSaveLoad } from "@/components/shared/SceneSaveLoad";
import { ViewToggle } from "@/components/shared/ViewToggle";
import { Workspace } from "@/components/shared/workspace/Workspace";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Beam2D } from "@/components/viz/Beam2D";
import { BeamDiagrams } from "@/components/viz/BeamDiagrams";
import { BeamResults } from "@/components/viz/BeamResults";
import { beamFormulas } from "@/lib/formulas/beam";
import { beamPresets } from "@/lib/presets/beam";
import { beamSystemSchema } from "@/lib/schemas/beam";
import { isTyping } from "@/lib/utils";
import { useBeamAnalysis, useBeamStore } from "@/store/beamState";

const Beam3D = dynamic(() => import("@/components/viz/Beam3D").then((m) => m.Beam3D), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted-foreground">Loading 3D view…</div>,
});

export function BeamSandbox() {
  useShortcuts();
  const system = useBeamStore((s) => s.system);
  const viewMode = useBeamStore((s) => s.viewMode);
  const presetId = useBeamStore((s) => s.presetId);
  const { setViewMode, loadPreset, loadSystem } = useBeamStore.getState();
  const result = useBeamAnalysis();
  const preset = beamPresets.find((p) => p.id === presetId);

  return (
    <Workspace
      course={{ name: "Strength of Materials", href: "/lab/strength-of-materials" }}
      title="Beam sandbox"
      description={preset?.description}
      actions={
        <>
          <Select value={presetId ?? ""} onValueChange={loadPreset}>
            <SelectTrigger size="sm" className="w-56 xl:w-64">
              <SelectValue placeholder="Custom beam (load a preset…)" />
            </SelectTrigger>
            <SelectContent>
              {beamPresets.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ViewToggle value={viewMode} onChange={setViewMode} />
          <SceneSaveLoad
            module="beam"
            getSystem={() => useBeamStore.getState().system}
            schema={beamSystemSchema}
            onLoad={loadSystem}
          />
          <PresentationMode />
        </>
      }
      toolbar={<BeamToolbar />}
      canvas={viewMode === "2d" ? <Beam2D /> : <Beam3D />}
      tray={[
        { title: "Shear force, bending moment and deflection", content: <BeamDiagrams /> },
      ]}
      inspector={[
        { id: "properties", label: "Properties", content: <BeamProperties /> },
        { id: "results", label: "Results", content: <BeamResults /> },
        { id: "formulas", label: "Formulas", content: <FormulaPanel formulas={beamFormulas(system, result)} /> },
      ]}
    />
  );
}

// V view · Del delete · Esc deselect. Capture phase, so an Esc used here does not also exit presentation.
function useShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const s = useBeamStore.getState();
      if (e.key === "v" || e.key === "V") s.setViewMode(s.viewMode === "2d" ? "3d" : "2d");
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

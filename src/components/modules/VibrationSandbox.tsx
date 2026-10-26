"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { VibrationPlayback } from "@/components/controls/VibrationPlayback";
import { VibrationProperties } from "@/components/controls/VibrationProperties";
import { VibrationToolbar } from "@/components/controls/VibrationToolbar";
import { FormulaPanel } from "@/components/shared/FormulaPanel";
import { PresentationMode } from "@/components/shared/PresentationMode";
import { SceneSaveLoad } from "@/components/shared/SceneSaveLoad";
import { ViewToggle } from "@/components/shared/ViewToggle";
import { Workspace } from "@/components/shared/workspace/Workspace";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TimePlot } from "@/components/viz/TimePlot";
import { Vibration2D } from "@/components/viz/Vibration2D";
import { VibrationModes } from "@/components/viz/VibrationModes";
import { useAnimationLoop } from "@/hooks/useAnimationLoop";
import { fmt } from "@/lib/format";
import { vibrationFormulas } from "@/lib/formulas/vibration";
import { seriesColor } from "@/lib/layout/vibration";
import { vibrationPresets } from "@/lib/presets/vibration";
import { vibrationSystemSchema } from "@/lib/schemas/vibration";
import { isTyping } from "@/lib/utils";
import { HISTORY_SECONDS, tick, useVibrationSim } from "@/store/vibrationSim";
import { useAnalysis, useVibrationStore } from "@/store/vibrationState";

const Vibration3D = dynamic(() => import("@/components/viz/Vibration3D").then((m) => m.Vibration3D), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted-foreground">Loading 3D view…</div>,
});

export function VibrationSandbox() {
  useAnimationLoop(tick);
  useShortcuts();

  const system = useVibrationStore((s) => s.system);
  const viewMode = useVibrationStore((s) => s.viewMode);
  const presetId = useVibrationStore((s) => s.presetId);
  const { setViewMode, loadPreset, loadSystem } = useVibrationStore.getState();
  const analysis = useAnalysis();
  const formulas = vibrationFormulas(system, analysis.mats, analysis.modal, analysis.amplitudes);
  const preset = vibrationPresets.find((p) => p.id === presetId);

  return (
    <Workspace
      course={{ name: "Mechanics of Machines", href: "/lab/mechanics-of-machines" }}
      title="Vibration sandbox"
      description={preset?.description}
      actions={
        <>
          <Select value={presetId ?? ""} onValueChange={loadPreset}>
            <SelectTrigger size="sm" className="w-56 xl:w-64">
              <SelectValue placeholder="Custom system (load a preset…)" />
            </SelectTrigger>
            <SelectContent>
              {vibrationPresets.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ViewToggle value={viewMode} onChange={setViewMode} />
          <SceneSaveLoad
            module="vibration"
            getSystem={() => useVibrationStore.getState().system}
            schema={vibrationSystemSchema}
            onLoad={loadSystem}
          />
          <PresentationMode />
        </>
      }
      toolbar={<VibrationToolbar />}
      canvas={viewMode === "2d" ? <Vibration2D /> : <Vibration3D />}
      canvasFooter={<VibrationPlayback />}
      tray={[
        { title: "Displacement x(t)", content: <div className="h-52"><VibrationPlot /></div> },
      ]}
      inspector={[
        { id: "properties", label: "Properties", content: <VibrationProperties /> },
        { id: "modes", label: "Frequencies", content: <VibrationModes /> },
        { id: "formulas", label: "Formulas", content: <FormulaPanel formulas={formulas} /> },
      ]}
    />
  );
}

function VibrationPlot() {
  const masses = useVibrationStore((s) => s.system.masses);
  const playback = useVibrationStore((s) => s.playback);
  const history = useVibrationSim((s) => s.history);
  const t = history.map((h) => h.t);
  const series = masses.map((m, i) => ({
    label: m.label,
    color: seriesColor(i),
    values: history.map((h) => (h.x[i] ?? 0) * 1000),
  }));
  const peaks = series.map((s) => Math.max(0, ...s.values.map(Math.abs)));

  return (
    <div className="flex h-full flex-col gap-1">
      <div className="text-xs text-muted-foreground tabular-nums">
        Peak |x| over the last {HISTORY_SECONDS} s:{" "}
        {series.map((s, i) => `${s.label} ${fmt(peaks[i])} mm`).join(" · ") || "—"}
      </div>
      <div className="min-h-0 flex-1">
        <TimePlot
          t={t}
          series={series}
          window={HISTORY_SECONDS}
          yLabel="x (mm)"
          overlay={playback.kind === "mode" ? `Showing mode ${playback.index + 1} shape. The time plot is paused.` : undefined}
        />
      </div>
    </div>
  );
}

// Space play/pause · R restart · V view · Del delete · Esc cancel tool / deselect.
// Registered in the capture phase so an Esc used here does not also exit presentation mode.
function useShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const s = useVibrationStore.getState();
      switch (e.key) {
        case " ":
          e.preventDefault();
          s.setRunning(!s.running);
          break;
        case "r":
        case "R":
          s.restart();
          break;
        case "v":
        case "V":
          s.setViewMode(s.viewMode === "2d" ? "3d" : "2d");
          break;
        case "Delete":
        case "Backspace":
          if (s.selection) {
            e.preventDefault();
            s.remove(s.selection.kind, s.selection.id);
          }
          break;
        case "Escape":
          if (s.tool) {
            e.preventDefault();
            s.cancelTool();
          } else if (s.selection) {
            e.preventDefault();
            s.select(null);
          }
          break;
      }
    };
    // Stop Space from also "clicking" whichever button has focus.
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

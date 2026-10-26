"use client";

import { Play } from "lucide-react";
import { fmt } from "@/lib/format";
import { useAnalysis, useVibrationStore } from "@/store/vibrationState";
import { seriesColor } from "@/lib/layout/vibration";

/** Natural frequencies, damping ratios and mode-shape playback. */
export function VibrationModes() {
  const system = useVibrationStore((s) => s.system);
  const playback = useVibrationStore((s) => s.playback);
  const setPlayback = useVibrationStore((s) => s.setPlayback);
  const { modal } = useAnalysis();
  const damped = system.dampers.length > 0;

  if (modal.modes.length === 0) return <p className="text-sm text-muted-foreground">No masses yet.</p>;

  return (
    <div className="space-y-2">
      <table className="w-full text-sm tabular-nums">
        <thead className="text-xs text-muted-foreground">
          <tr className="text-right">
            <th className="text-left font-medium">Mode</th>
            <th className="font-medium">ω (rad/s)</th>
            <th className="font-medium">f (Hz)</th>
            {damped && <th className="font-medium">ζ</th>}
            <th />
          </tr>
        </thead>
        <tbody>
          {modal.modes.map((md, i) => {
            const active = playback.kind === "mode" && playback.index === i;
            return (
              <tr key={i} className={`text-right ${active ? "bg-muted" : ""}`}>
                <td className="py-1 text-left font-medium">{i + 1}</td>
                <td>{md.omega === 0 ? "0 (rigid)" : fmt(md.omega)}</td>
                <td>{fmt(md.fHz)}</td>
                {damped && <td>{md.omega === 0 ? "—" : fmt(md.zeta)}</td>}
                <td className="pl-2">
                  <button
                    onClick={() => setPlayback(active ? { kind: "response" } : { kind: "mode", index: i })}
                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium ${
                      active ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                    }`}
                    title="Animate this mode shape"
                  >
                    <Play className="size-3" /> Shape
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {damped && !modal.proportional && (
        <p className="text-xs text-muted-foreground">
          Damping is not proportional, so modal ζ values are approximate. The time response is exact.
        </p>
      )}
      {playback.kind === "mode" && modal.modes[playback.index] && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="text-muted-foreground">φ{playback.index + 1}:</span>
          {modal.modes[playback.index].shape.map((v, i) => (
            <span key={i} className="inline-flex items-center gap-1 tabular-nums">
              <span className="inline-block size-2 rounded-sm" style={{ background: seriesColor(i) }} />
              {system.masses[i]?.label} {fmt(v)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

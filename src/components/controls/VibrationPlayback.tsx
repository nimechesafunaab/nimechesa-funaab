"use client";

import { Pause, Play, RotateCcw, Scan } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { fmt } from "@/lib/format";
import { useVibrationSim } from "@/store/vibrationSim";
import { analyze, useVibrationStore } from "@/store/vibrationState";

const SPEEDS = [0.1, 0.25, 0.5, 1, 2];

// Motion scale slider works in log space: drawing units per metre, 0.5 … 500.
const GAIN_MIN = 0.5;
const GAIN_MAX = 500;
const toPos = (g: number) => (100 * Math.log(g / GAIN_MIN)) / Math.log(GAIN_MAX / GAIN_MIN);
const fromPos = (p: number) => Number((GAIN_MIN * (GAIN_MAX / GAIN_MIN) ** (p / 100)).toPrecision(2));

/** Scale the drawing so the largest expected displacement is about 0.6 of a mass width. */
function fitMotion() {
  const store = useVibrationStore.getState();
  let peak = 0;
  for (const s of useVibrationSim.getState().history) for (const v of s.x) peak = Math.max(peak, Math.abs(v));
  for (const m of store.system.masses) peak = Math.max(peak, Math.abs(m.x0));
  for (const amps of analyze(store.system).amplitudes) {
    for (const v of amps) if (Number.isFinite(v)) peak = Math.max(peak, v);
  }
  if (peak > 0) store.setDisplayGain(Math.min(GAIN_MAX, Math.max(GAIN_MIN, Number((0.6 / peak).toPrecision(2)))));
}

export function VibrationPlayback() {
  const running = useVibrationStore((s) => s.running);
  const timeScale = useVibrationStore((s) => s.timeScale);
  const gain = useVibrationStore((s) => s.displayGain);
  const playback = useVibrationStore((s) => s.playback);
  const { setRunning, restart, setTimeScale, setDisplayGain, setPlayback } = useVibrationStore.getState();
  const t = useVibrationSim((s) => s.state.t);
  const slowedDown = useVibrationSim((s) => s.slowedDown);

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex items-center gap-1.5">
        <Button size="sm" onClick={() => setRunning(!running)} title="Play / pause (Space)" className="w-20">
          {running ? <Pause /> : <Play />} {running ? "Pause" : "Play"}
        </Button>
        <Button variant="outline" size="sm" onClick={restart} title="Restart from initial conditions (R)">
          <RotateCcw /> Restart
        </Button>
      </div>

      {playback.kind === "mode" ? (
        <div className="flex items-center gap-2 text-sm">
          <span className="font-medium">Animating mode {playback.index + 1}</span>
          <Button variant="outline" size="sm" onClick={() => setPlayback({ kind: "response" })}>
            Back to response
          </Button>
        </div>
      ) : (
        <>
          <span className="font-mono text-sm tabular-nums">t = {fmt(t, 3)} s</span>
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Simulation speed">
            <span className="mr-1 text-xs text-muted-foreground">Speed</span>
            {SPEEDS.map((v) => (
              <button
                key={v}
                role="radio"
                aria-checked={timeScale === v}
                onClick={() => setTimeScale(v)}
                className={`h-6 rounded px-1.5 text-xs font-medium tabular-nums ${
                  timeScale === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {v}×
              </button>
            ))}
          </div>
          {slowedDown && <span className="text-xs text-destructive">Running slower than requested (stiff system)</span>}
        </>
      )}

      <div className="flex min-w-48 flex-1 items-center gap-2">
        <span className="text-xs whitespace-nowrap text-muted-foreground">Motion scale</span>
        <Slider
          aria-label="Motion scale"
          min={0}
          max={100}
          step={0.5}
          value={[toPos(gain)]}
          onValueChange={([p]) => setDisplayGain(fromPos(p))}
          className="max-w-48 [&_[data-slot=slider-thumb]]:size-4"
        />
        <Button variant="ghost" size="sm" onClick={fitMotion} title="Fit motion to the view">
          <Scan /> Fit
        </Button>
      </div>
    </div>
  );
}

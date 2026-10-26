"use client";

import { ChevronLeft, ChevronRight, Pause, Play, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCycleStore } from "@/store/cycleState";

/** Play the moving state marker, and add, reorder or delete processes. */
export function CycleToolbar() {
  const playing = useCycleStore((s) => s.playing);
  const selection = useCycleStore((s) => s.selection);
  const { setPlaying, addProcess, removeProcess, moveProcess } = useCycleStore.getState();
  const id = selection?.kind === "process" ? selection.id : null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button size="sm" className="w-20" onClick={() => setPlaying(!playing)} title="Play / pause (Space)">
        {playing ? <Pause /> : <Play />} {playing ? "Pause" : "Play"}
      </Button>
      <Button variant="outline" size="sm" onClick={addProcess} title="Insert a process after the selected one">
        <Plus /> Process
      </Button>
      <Button variant="outline" size="sm" disabled={!id} onClick={() => id && moveProcess(id, -1)} title="Move earlier in the cycle">
        <ChevronLeft /> Earlier
      </Button>
      <Button variant="outline" size="sm" disabled={!id} onClick={() => id && moveProcess(id, 1)} title="Move later in the cycle">
        Later <ChevronRight />
      </Button>
      <Button variant="ghost" size="sm" disabled={!id} onClick={() => id && removeProcess(id)} title="Delete selected (Del)">
        <Trash2 /> Delete
      </Button>
      <span className="ml-auto text-xs text-muted-foreground">Drag state points on the diagrams to change T, p or v.</span>
    </div>
  );
}

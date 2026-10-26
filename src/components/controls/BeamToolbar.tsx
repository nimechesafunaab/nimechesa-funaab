"use client";

import { ArrowDown, RotateCcw, Trash2, Triangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBeamStore } from "@/store/beamState";

/** Add supports and loads; they appear at a free spot and can then be dragged along the beam. */
export function BeamToolbar() {
  const selection = useBeamStore((s) => s.selection);
  const showReactions = useBeamStore((s) => s.showReactions);
  const { addSupport, addPointLoad, addMoment, addDistributed, remove, setShowReactions } = useBeamStore.getState();

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-muted-foreground">Supports</span>
      <Button variant="outline" size="sm" onClick={() => addSupport("pin")}>
        <Triangle /> Pin
      </Button>
      <Button variant="outline" size="sm" onClick={() => addSupport("roller")}>
        <Triangle /> Roller
      </Button>
      <Button variant="outline" size="sm" onClick={() => addSupport("fixed")}>
        <span className="inline-block h-3.5 w-1 bg-current" /> Fixed
      </Button>
      <span className="ml-2 text-xs text-muted-foreground">Loads</span>
      <Button variant="outline" size="sm" onClick={addPointLoad}>
        <ArrowDown /> Point
      </Button>
      <Button variant="outline" size="sm" onClick={addDistributed}>
        <span className="inline-flex gap-px">
          <ArrowDown className="size-3" />
          <ArrowDown className="size-3" />
        </span>
        Distributed
      </Button>
      <Button variant="outline" size="sm" onClick={addMoment}>
        <RotateCcw /> Moment
      </Button>
      <Button
        variant="ghost"
        size="sm"
        disabled={!selection}
        onClick={() => selection && remove(selection.kind, selection.id)}
        title="Delete selected (Del)"
      >
        <Trash2 /> Delete
      </Button>
      <label className="ml-auto inline-flex items-center gap-1.5 text-sm">
        <input type="checkbox" checked={showReactions} onChange={(e) => setShowReactions(e.target.checked)} className="size-4 accent-current" />
        Reactions
      </label>
    </div>
  );
}

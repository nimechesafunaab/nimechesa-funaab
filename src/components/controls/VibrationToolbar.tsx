"use client";

import { BrickWall, Cylinder, MoveRight, Square, Trash2, Waves, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useVibrationStore } from "@/store/vibrationState";

const hints = {
  spring: ["Click the first end of the spring (a mass or a wall).", "Now click the other end."],
  damper: ["Click the first end of the damper (a mass or a wall).", "Now click the other end."],
  force: ["Click the mass the force acts on.", ""],
};

/** Add/remove components. Springs, dampers and forces are placed by clicking nodes. */
export function VibrationToolbar() {
  const tool = useVibrationStore((s) => s.tool);
  const selection = useVibrationStore((s) => s.selection);
  const message = useVibrationStore((s) => s.message);
  const { addMass, addAnchor, startTool, cancelTool, remove } = useVibrationStore.getState();

  const toolButton = (kind: "spring" | "damper" | "force", icon: React.ReactNode, label: string) => (
    <Button
      variant={tool?.kind === kind ? "default" : "outline"}
      size="sm"
      onClick={() => (tool?.kind === kind ? cancelTool() : startTool(kind))}
    >
      {icon} {label}
    </Button>
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button variant="outline" size="sm" onClick={addMass}>
        <Square /> Mass
      </Button>
      <Button variant="outline" size="sm" onClick={addAnchor}>
        <BrickWall /> Wall
      </Button>
      {toolButton("spring", <Waves />, "Spring")}
      {toolButton("damper", <Cylinder />, "Damper")}
      {toolButton("force", <MoveRight />, "Force")}
      <Button
        variant="ghost"
        size="sm"
        disabled={!selection}
        onClick={() => selection && remove(selection.kind, selection.id)}
        title="Delete selected (Del)"
      >
        <Trash2 /> Delete
      </Button>
      {tool && (
        <span className="ml-1 inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-sm">
          {hints[tool.kind][tool.from ? 1 : 0]}
          <button onClick={cancelTool} className="rounded p-0.5 hover:bg-background" title="Cancel (Esc)">
            <X className="size-3.5" />
          </button>
        </span>
      )}
      {message && <span className="ml-1 text-sm font-medium text-destructive">{message}</span>}
    </div>
  );
}

"use client";

import { Circle, Container, Droplets, Fan, Minus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePipeStore } from "@/store/pipeState";

const hints = {
  pipe: ["Click the first end of the pipe.", "Now click the other end."],
  pump: ["Click the pump's suction side.", "Now click its discharge side."],
};

/** Add nodes, then connect pipes and pumps by clicking two nodes. */
export function PipeToolbar() {
  const tool = usePipeStore((s) => s.tool);
  const selection = usePipeStore((s) => s.selection);
  const message = usePipeStore((s) => s.message);
  const showGradeLines = usePipeStore((s) => s.showGradeLines);
  const animate = usePipeStore((s) => s.animate);
  const { addNode, startTool, cancelTool, remove, setShowGradeLines, setAnimate } = usePipeStore.getState();

  const toolButton = (kind: "pipe" | "pump", icon: React.ReactNode, label: string) => (
    <Button variant={tool?.kind === kind ? "default" : "outline"} size="sm" onClick={() => (tool?.kind === kind ? cancelTool() : startTool(kind))}>
      {icon} {label}
    </Button>
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button variant="outline" size="sm" onClick={() => addNode("reservoir")}>
        <Container /> Reservoir
      </Button>
      <Button variant="outline" size="sm" onClick={() => addNode("junction")}>
        <Circle /> Junction
      </Button>
      <Button variant="outline" size="sm" onClick={() => addNode("outlet")}>
        <Droplets /> Outlet
      </Button>
      {toolButton("pipe", <Minus />, "Pipe")}
      {toolButton("pump", <Fan />, "Pump")}
      <Button variant="ghost" size="sm" disabled={!selection} onClick={() => selection && remove(selection.kind, selection.id)} title="Delete selected (Del)">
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
      <div className="ml-auto flex items-center gap-3 text-sm">
        <label className="inline-flex items-center gap-1.5">
          <input type="checkbox" className="size-4" checked={showGradeLines} onChange={(e) => setShowGradeLines(e.target.checked)} />
          Grade lines
        </label>
        <label className="inline-flex items-center gap-1.5">
          <input type="checkbox" className="size-4" checked={animate} onChange={(e) => setAnimate(e.target.checked)} />
          Animate flow
        </label>
      </div>
    </div>
  );
}

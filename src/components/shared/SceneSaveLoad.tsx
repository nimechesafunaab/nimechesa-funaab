"use client";

import { Download, Upload } from "lucide-react";
import { useRef, useState } from "react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { parseScene, toSceneJson } from "@/lib/scene";

interface Props<T> {
  module: string;
  getSystem: () => T;
  schema: z.ZodType<T>;
  onLoad: (system: T) => void;
}

/** Saves the current system as a JSON scene file and loads one back (validated). */
export function SceneSaveLoad<T>({ module, getSystem, schema, onLoad }: Props<T>) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const blob = new Blob([toSceneJson(module, getSystem())], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${module}-scene.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const load = async (file: File) => {
    const result = parseScene(await file.text(), module, schema);
    if (result.ok) {
      setError(null);
      onLoad(result.system);
    } else {
      setError(result.error);
    }
  };

  return (
    <div className="relative flex items-center gap-1">
      <Button variant="outline" size="sm" onClick={save} title="Save scene as JSON">
        <Download /> Save
      </Button>
      <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()} title="Load a JSON scene">
        <Upload /> Load
      </Button>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void load(file);
          e.target.value = "";
        }}
      />
      {error && (
        <button
          role="alert"
          onClick={() => setError(null)}
          title="Dismiss"
          className="absolute top-full right-0 z-20 mt-1 w-72 rounded-md border border-destructive/40 bg-background p-2 text-left text-xs text-destructive shadow-md"
        >
          {error}
        </button>
      )}
    </div>
  );
}

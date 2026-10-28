"use client";

import { ChevronDown, PanelRightClose, PanelRightOpen } from "lucide-react";
import Link from "next/link";
import { Tabs } from "radix-ui";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useLabShell } from "@/store/labShellState";

export interface InspectorTab {
  id: string;
  label: string;
  content: ReactNode;
}

export interface TrayPanel {
  title: string;
  content: ReactNode;
}

interface Props {
  course: { name: string; href: string };
  title: string;
  description?: string; // the loaded preset's description
  actions: ReactNode; // preset picker, 2D/3D, save/load, present
  toolbar?: ReactNode; // tools for the canvas (add, delete, …)
  canvas: ReactNode; // the 2D or 3D view; it fills the space, so views must size to their container
  canvasFooter?: ReactNode; // e.g. playback controls
  tray?: TrayPanel[]; // charts under the canvas, collapsible
  trayNote?: ReactNode; // a legend line under the tray
  inspector: InspectorTab[]; // tabs beside the canvas: properties, results, formulas…
}

/**
 * The sandbox workspace. Wide screens: one compact top bar, then a full-height canvas (with a
 * collapsible chart tray under it) and a collapsible inspector on the right, all inside the viewport.
 * Narrow screens: the same parts stacked and scrolling.
 */
export function Workspace({ course, title, description, actions, toolbar, canvas, canvasFooter, tray, trayNote, inspector }: Props) {
  const inspectorOpen = useLabShell((s) => s.inspectorOpen);
  const trayOpen = useLabShell((s) => s.trayOpen);
  const { toggleInspector, toggleTray } = useLabShell.getState();
  const [tab, setTab] = useState(inspector[0]?.id);

  return (
    <div className="flex flex-col lg:h-svh" style={{ backgroundImage: "var(--glow)" }}>
      {/* Compact top bar */}
      <header className="sticky top-0 z-20 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border/70 bg-card/75 px-4 py-2 backdrop-blur-xl lg:h-14 lg:flex-nowrap lg:py-0">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-baseline gap-2">
            <Link href={course.href} data-chrome className="shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground">
              {course.name} /
            </Link>
            <h1 className="truncate text-base font-semibold tracking-tight">{title}</h1>
          </div>
          {description && (
            <p className="truncate text-xs text-muted-foreground" title={description}>
              {description}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <button
            type="button"
            onClick={toggleInspector}
            aria-pressed={inspectorOpen}
            title={inspectorOpen ? "Hide inspector" : "Show inspector"}
            className="hidden size-8 place-items-center rounded-lg bg-card text-muted-foreground shadow-[var(--shadow-raised)] hover:text-foreground lg:grid"
          >
            {inspectorOpen ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
            <span className="sr-only">{inspectorOpen ? "Hide inspector" : "Show inspector"}</span>
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Canvas column */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 p-2 lg:p-3">
          {toolbar}
          <div className="relative h-[55svh] min-h-80 overflow-hidden rounded-2xl bg-card shadow-[var(--shadow-card)] lg:h-auto lg:min-h-0 lg:flex-1">
            {canvas}
          </div>
          {canvasFooter}

          {tray && tray.length > 0 && (
            <section className="shrink-0 rounded-2xl bg-card shadow-[var(--shadow-card)]">
              <button
                type="button"
                onClick={toggleTray}
                aria-expanded={trayOpen}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-semibold"
              >
                <span className="truncate">{tray.map((p) => p.title).join(" · ")}</span>
                <ChevronDown className={cn("size-4 shrink-0 transition-transform", !trayOpen && "-rotate-90")} />
              </button>
              {trayOpen && (
                <div className="border-t px-3 pt-2 pb-3 lg:max-h-[42svh] lg:overflow-y-auto">
                  <div className={cn("grid gap-3", tray.length > 1 && "md:grid-cols-2")}>
                    {tray.map((p) => (
                      <div key={p.title} className="min-w-0">
                        {tray.length > 1 && <h2 className="mb-1 text-xs font-medium text-muted-foreground">{p.title}</h2>}
                        {p.content}
                      </div>
                    ))}
                  </div>
                  {trayNote && <p className="mt-2 text-xs text-muted-foreground">{trayNote}</p>}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Inspector */}
        <Tabs.Root
          value={tab}
          onValueChange={setTab}
          className={cn(
            "flex min-h-0 flex-col border-t bg-card lg:my-3 lg:mr-3 lg:w-[24rem] lg:shrink-0 lg:rounded-2xl lg:border-t-0 lg:shadow-[var(--shadow-card)]",
            !inspectorOpen && "lg:hidden",
          )}
        >
          <Tabs.List aria-label="Inspector" className="m-2.5 flex shrink-0 gap-1 rounded-xl bg-muted p-1">
            {inspector.map((t) => (
              <Tabs.Trigger
                key={t.id}
                value={t.id}
                className="flex-1 rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-[var(--shadow-raised)]"
              >
                {t.label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {inspector.map((t) => (
            <Tabs.Content key={t.id} value={t.id} className="min-h-0 flex-1 overflow-y-auto p-3 outline-none">
              {t.content}
            </Tabs.Content>
          ))}
        </Tabs.Root>
      </div>
    </div>
  );
}

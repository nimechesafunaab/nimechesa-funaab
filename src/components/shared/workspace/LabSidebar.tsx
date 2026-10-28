"use client";

import { ArrowLeft, Car, Cog, Droplets, Flame, Menu, Moon, PanelLeftClose, PanelLeftOpen, Ruler, Sun, Wrench, X, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { courses } from "@/lib/courses";
import { cn } from "@/lib/utils";
import { useLabShell } from "@/store/labShellState";

const icons: Record<string, LucideIcon> = {
  "strength-of-materials": Ruler,
  "fluid-mechanics": Droplets,
  "applied-thermodynamics": Flame,
  "mechanics-of-machines": Cog,
  "machine-design": Wrench,
  automobiles: Car,
};

const Logo = ({ compact = false }: { compact?: boolean }) => (
  <Link href="/lab" className="group flex items-center gap-2.5 font-semibold text-sidebar-accent-foreground" title="MechLab home">
    <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-gradient-to-b from-[#ffad3d] to-mech-amber text-graphite shadow-[0_1px_0_rgb(255_255_255/45%)_inset,0_4px_10px_-4px_rgb(250_150_20/70%)]">
      <GearIcon teeth={9} className="size-5 transition-transform duration-700 group-hover:rotate-[160deg] motion-reduce:transition-none" />
    </span>
    {!compact && <span className="text-[15px] tracking-tight">MechLab</span>}
  </Link>
);

/** Light/dark switch. The lab remembers the choice; presentation mode is always dark. */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const theme = useLabShell((s) => s.theme);
  const setTheme = useLabShell((s) => s.setTheme);
  const dark = theme === "dark";
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      title={label}
      aria-label={label}
      className={cn(
        "flex items-center gap-2 rounded-lg text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        compact ? "size-9 justify-center" : "w-full px-2.5 py-2",
      )}
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
      {!compact && (dark ? "Light mode" : "Dark mode")}
    </button>
  );
}

/** Every course and its modules; built modules link to their sandbox, the rest are listed as coming soon. */
function CourseNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Courses" className="space-y-5">
      {courses.map((c) => {
        const courseHref = `/lab/${c.slug}`;
        const Icon = icons[c.slug] ?? Cog;
        const built = c.modules.filter((m) => m.href).length;
        return (
          <div key={c.slug}>
            <Link
              href={courseHref}
              onClick={onNavigate}
              aria-current={pathname === courseHref ? "page" : undefined}
              className="flex items-center gap-2 rounded-md px-2 py-1 text-[11px] font-semibold tracking-[0.08em] text-sidebar-foreground/60 uppercase hover:text-sidebar-accent-foreground aria-[current=page]:text-sidebar-accent-foreground"
            >
              <Icon className="size-3.5 shrink-0" />
              <span className="flex-1 truncate">{c.name}</span>
              <span className="font-medium tabular-nums">
                {built}/{c.modules.length}
              </span>
            </Link>
            <div className="mx-2 mt-1 h-0.5 overflow-hidden rounded-full bg-sidebar-accent" aria-hidden>
              <div className="h-full rounded-full bg-mech-amber" style={{ width: `${(100 * built) / c.modules.length}%` }} />
            </div>
            <ul className="mt-1 space-y-0.5">
              {c.modules.map((m) => (
                <li key={m.name}>
                  {m.href ? (
                    <Link
                      href={m.href}
                      onClick={onNavigate}
                      aria-current={pathname === m.href ? "page" : undefined}
                      className="lab-nav-item relative block rounded-lg py-1.5 pr-2 pl-7 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground aria-[current=page]:bg-sidebar-primary aria-[current=page]:font-medium aria-[current=page]:text-sidebar-primary-foreground"
                    >
                      {m.name.split(":")[0]}
                    </Link>
                  ) : (
                    <span className="block py-1 pr-2 pl-7 text-sm text-sidebar-foreground/45">
                      {m.name.split(":")[0]} <span className="text-[11px]">· soon</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

/** The collapsed sidebar: one icon per course. */
function CourseRail() {
  const pathname = usePathname();
  return (
    <nav aria-label="Courses" className="flex flex-col items-center gap-1">
      {courses.map((c) => {
        const Icon = icons[c.slug] ?? Cog;
        const here = pathname.startsWith(`/lab/${c.slug}`);
        return (
          <Link
            key={c.slug}
            href={`/lab/${c.slug}`}
            title={c.name}
            aria-current={here ? "page" : undefined}
            className="grid size-9 place-items-center rounded-lg text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground aria-[current=page]:bg-sidebar-primary aria-[current=page]:text-sidebar-primary-foreground"
          >
            <Icon className="size-4" />
            <span className="sr-only">{c.name}</span>
          </Link>
        );
      })}
    </nav>
  );
}

const SiteLink = ({ onClick }: { onClick?: () => void }) => (
  <Link href="/" onClick={onClick} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
    <ArrowLeft className="size-4" />
    NiMechESa site
  </Link>
);

/**
 * Lab navigation: white in light mode, graphite in dark. Wide screens: a sticky sidebar that collapses to an icon
 * rail. Narrow screens: a top bar whose menu opens the same list as a drawer. Hidden in presentation
 * mode ([data-chrome]).
 */
export function LabSidebar() {
  const open = useLabShell((s) => s.sidebarOpen);
  const toggle = useLabShell((s) => s.toggleSidebar);
  const [drawer, setDrawer] = useState(false);
  const closeDrawer = () => setDrawer(false);
  const iconButton = "grid size-9 place-items-center rounded-lg text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";

  return (
    <>
      {/* Wide screens */}
      <aside
        data-chrome
        className={cn(
          "sticky top-0 hidden h-svh shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-300 lg:flex",
          open ? "w-64" : "w-16",
        )}
      >
        <div className={cn("flex h-14 items-center px-3", open ? "justify-between" : "justify-center")}>
          <Logo compact={!open} />
          {open && (
            <button type="button" onClick={toggle} title="Collapse sidebar" className={iconButton}>
              <PanelLeftClose className="size-4" />
              <span className="sr-only">Collapse sidebar</span>
            </button>
          )}
        </div>
        <div className={cn("scroll-hover min-h-0 flex-1 overflow-y-auto py-3", open ? "px-2" : "px-0")}>{open ? <CourseNav /> : <CourseRail />}</div>
        <div className={cn("space-y-0.5 border-t border-sidebar-border py-2", open ? "px-2" : "flex flex-col items-center px-0")}>
          {!open && (
            <button type="button" onClick={toggle} title="Expand sidebar" className={iconButton}>
              <PanelLeftOpen className="size-4" />
              <span className="sr-only">Expand sidebar</span>
            </button>
          )}
          <ThemeToggle compact={!open} />
          {open && <SiteLink />}
        </div>
      </aside>

      {/* Narrow screens */}
      <div data-chrome className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-sidebar-border bg-sidebar/85 px-3 text-sidebar-foreground backdrop-blur-xl lg:hidden">
        <Logo />
        <div className="flex items-center gap-1">
          <ThemeToggle compact />
          <button type="button" onClick={() => setDrawer(true)} aria-expanded={drawer} aria-controls="lab-drawer" className="grid size-10 place-items-center rounded-lg hover:bg-sidebar-accent">
            <Menu className="size-5" />
            <span className="sr-only">Open courses</span>
          </button>
        </div>
      </div>
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-graphite/40 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeDrawer} />
            <motion.aside
              id="lab-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Courses"
              className="fixed inset-y-0 left-0 z-50 flex w-[min(20rem,85vw)] flex-col bg-sidebar text-sidebar-foreground shadow-xl lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              onKeyDown={(e) => e.key === "Escape" && closeDrawer()}
            >
              <div className="flex h-14 items-center justify-between px-3">
                <Logo />
                <button type="button" onClick={closeDrawer} autoFocus className="grid size-10 place-items-center rounded-lg hover:bg-sidebar-accent">
                  <X className="size-5" />
                  <span className="sr-only">Close courses</span>
                </button>
              </div>
              <div className="scroll-hover min-h-0 flex-1 overflow-y-auto px-2 py-3">
                <CourseNav onNavigate={closeDrawer} />
              </div>
              <div className="border-t border-sidebar-border px-2 py-2">
                <SiteLink onClick={closeDrawer} />
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

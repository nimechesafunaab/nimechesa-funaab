"use client";

import { ArrowLeft, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { courses } from "@/lib/courses";
import { cn } from "@/lib/utils";
import { useLabShell } from "@/store/labShellState";

const Logo = () => (
  <Link href="/lab" className="group flex items-center gap-2 font-semibold">
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
      <GearIcon teeth={9} className="size-5 transition-transform duration-700 group-hover:rotate-[160deg] motion-reduce:transition-none" />
    </span>
    MechLab
  </Link>
);

/** Every course and its modules; built modules link to their sandbox, the rest are listed as coming soon. */
function CourseNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Courses" className="space-y-5">
      {courses.map((c) => {
        const courseHref = `/lab/${c.slug}`;
        return (
          <div key={c.slug}>
            <Link
              href={courseHref}
              onClick={onNavigate}
              aria-current={pathname === courseHref ? "page" : undefined}
              className="block px-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase hover:text-foreground aria-[current=page]:text-foreground"
            >
              {c.name}
            </Link>
            <ul className="mt-1.5 space-y-0.5">
              {c.modules.map((m) => (
                <li key={m.name}>
                  {m.href ? (
                    <Link
                      href={m.href}
                      onClick={onNavigate}
                      aria-current={pathname === m.href ? "page" : undefined}
                      className="block rounded-md px-2 py-1.5 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent aria-[current=page]:bg-sidebar-primary aria-[current=page]:font-medium aria-[current=page]:text-sidebar-primary-foreground"
                    >
                      {m.name.split(":")[0]}
                    </Link>
                  ) : (
                    <span className="block px-2 py-1 text-sm text-muted-foreground/80">
                      {m.name.split(":")[0]} <span className="text-xs">· soon</span>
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

const SiteLink = ({ onClick }: { onClick?: () => void }) => (
  <Link href="/" onClick={onClick} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
    <ArrowLeft className="size-4" />
    NiMechESa site
  </Link>
);

/**
 * Lab navigation. Wide screens: a sticky sidebar that collapses to a slim rail. Narrow screens: a top bar
 * whose menu opens the same list as a drawer. Hidden in presentation mode ([data-chrome]).
 */
export function LabSidebar() {
  const open = useLabShell((s) => s.sidebarOpen);
  const toggle = useLabShell((s) => s.toggleSidebar);
  const [drawer, setDrawer] = useState(false);
  const closeDrawer = () => setDrawer(false);

  return (
    <>
      {/* Wide screens */}
      <aside
        data-chrome
        className={cn(
          "sticky top-0 hidden h-svh shrink-0 flex-col border-r bg-sidebar transition-[width] duration-300 lg:flex",
          open ? "w-64" : "w-14",
        )}
      >
        <div className={cn("flex h-14 items-center border-b px-3", open ? "justify-between" : "justify-center")}>
          {open && <Logo />}
          <button
            type="button"
            onClick={toggle}
            title={open ? "Collapse sidebar" : "Expand sidebar"}
            className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
          >
            {open ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
            <span className="sr-only">{open ? "Collapse sidebar" : "Expand sidebar"}</span>
          </button>
        </div>
        {open && (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 py-4">
              <CourseNav />
            </div>
            <div className="border-t px-4 py-3">
              <SiteLink />
            </div>
          </>
        )}
      </aside>

      {/* Narrow screens */}
      <div data-chrome className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/90 px-3 backdrop-blur lg:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => setDrawer(true)}
          aria-expanded={drawer}
          aria-controls="lab-drawer"
          className="grid size-10 place-items-center rounded-md hover:bg-muted"
        >
          <Menu className="size-5" />
          <span className="sr-only">Open courses</span>
        </button>
      </div>
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-foreground/30 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeDrawer}
            />
            <motion.aside
              id="lab-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Courses"
              className="fixed inset-y-0 left-0 z-50 flex w-[min(20rem,85vw)] flex-col bg-sidebar shadow-xl lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              onKeyDown={(e) => e.key === "Escape" && closeDrawer()}
            >
              <div className="flex h-14 items-center justify-between border-b px-3">
                <Logo />
                <button type="button" onClick={closeDrawer} autoFocus className="grid size-10 place-items-center rounded-md hover:bg-sidebar-accent">
                  <X className="size-5" />
                  <span className="sr-only">Close courses</span>
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-2 py-4">
                <CourseNav onNavigate={closeDrawer} />
              </div>
              <div className="border-t px-4 py-3">
                <SiteLink onClick={closeDrawer} />
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

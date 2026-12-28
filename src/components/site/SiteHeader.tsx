"use client";

import { ChevronDown, Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { useState } from "react";
import { LibraryLink } from "@/components/site/LibraryLink";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { EASE, SPRING } from "@/components/site/motion/primitives";
import { nav } from "@/lib/site/content";
import { cn } from "@/lib/utils";
import Image from "next/image";

const isActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(href + "/");
const linkClass = (active: boolean) =>
  cn(
    "relative rounded-full px-3.5 py-2 text-sm font-medium transition-colors hover:text-ink",
    active ? "text-ink" : "text-steel",
  );

/** The paper pill behind the current page's link; it slides from link to link as you navigate. */
const ActivePill = () => (
  <motion.span
    layoutId="nav-active"
    transition={SPRING}
    className="absolute inset-0 -z-10 rounded-full bg-paper"
  />
);

const mobileList = {
  shown: { transition: { staggerChildren: 0.04, delayChildren: 0.05 } },
};
const mobileItem = {
  hidden: { opacity: 0, x: -12 },
  shown: { opacity: 1, x: 0, transition: { duration: 0.35, ease: EASE } },
};

/** Floating pill header for the public site. Below lg the links fold into a menu panel. */
export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const close = () => setOpen(false);

  return (
    <header
      className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-5"
      onKeyDown={(e) => e.key === "Escape" && close()}
    >
      <motion.div
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: EASE }}
        className="mx-auto flex max-w-7xl items-center gap-2 rounded-full border border-rule bg-white/85 py-1.5 pr-1.5 pl-2 shadow-[0_10px_30px_-18px_rgb(26_20_16/0.45)] backdrop-blur-md"
      >
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-full pr-2"
          onClick={close}
        >
          {/* <span className="grid size-9 place-items-center rounded-full bg-tangerine text-ink">
            <GearIcon
              teeth={9}
              className="size-6 transition-transform duration-700 ease-out group-hover:rotate-[160deg] motion-reduce:transition-none"
            />
          </span> */}
          <Image
            src="/logo.jpeg"
            alt=""
            width={36}
            height={36}
            preload
            className="size-9 rounded-full object-cover"
          />
          <span className="leading-none">
            <span className="block font-display text-base font-bold tracking-tight font-stretch-semi-expanded">
              NiMechESa
            </span>
            <span className="block font-mono text-[10px] tracking-[0.25em] text-steel">
              FUNAAB
            </span>
          </span>
        </Link>

        <nav aria-label="Main" className="ml-auto hidden lg:block">
          <ul className="isolate flex items-center gap-0.5">
            {nav.map((item) => {
              if (!("children" in item)) {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={linkClass(active)}
                    >
                      {active && <ActivePill />}
                      {item.label}
                    </Link>
                  </li>
                );
              }
              const active = item.children.some((c) =>
                isActive(pathname, c.href),
              );
              return (
                <li key={item.label}>
                  <DropdownMenu.Root
                    modal={false}
                    open={openMenu === item.label}
                    onOpenChange={(isOpen) =>
                      setOpenMenu(isOpen ? item.label : null)
                    }
                  >
                    <DropdownMenu.Trigger
                      className={cn(
                        linkClass(active),
                        "group inline-flex items-center gap-1 outline-none",
                      )}
                    >
                      {active && <ActivePill />}
                      {item.label}
                      <ChevronDown className="size-3.5 transition-transform group-data-[state=open]:rotate-180" />
                    </DropdownMenu.Trigger>
                    <AnimatePresence>
                      {openMenu === item.label && (
                        <DropdownMenu.Portal forceMount>
                          <DropdownMenu.Content
                            forceMount
                            asChild
                            align="start"
                            sideOffset={12}
                          >
                            <motion.div
                              initial={{ opacity: 0, y: -6, scale: 0.96 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{
                                opacity: 0,
                                y: -4,
                                scale: 0.98,
                                transition: { duration: 0.12 },
                              }}
                              transition={{ duration: 0.22, ease: EASE }}
                              style={{
                                transformOrigin:
                                  "var(--radix-dropdown-menu-content-transform-origin)",
                              }}
                              className="z-[60] min-w-44 rounded-2xl border border-rule bg-white p-1.5 shadow-[0_20px_40px_-20px_rgb(26_20_16/0.45)]"
                            >
                              {item.children.map((c) => (
                                <DropdownMenu.Item key={c.href} asChild>
                                  <Link
                                    href={c.href}
                                    aria-current={
                                      isActive(pathname, c.href)
                                        ? "page"
                                        : undefined
                                    }
                                    className="block rounded-xl px-3 py-2 text-sm font-medium text-ink outline-none data-[highlighted]:bg-paper aria-[current=page]:text-tangerine-700"
                                  >
                                    {c.label}
                                  </Link>
                                </DropdownMenu.Item>
                              ))}
                            </motion.div>
                          </DropdownMenu.Content>
                        </DropdownMenu.Portal>
                      )}
                    </AnimatePresence>
                  </DropdownMenu.Root>
                </li>
              );
            })}
          </ul>
        </nav>

        <LibraryLink className="ml-auto hidden py-1.5 sm:inline-flex lg:ml-2" />

        <button
          type="button"
          aria-expanded={open}
          aria-controls="mobile-nav"
          onClick={() => setOpen((o) => !o)}
          className="ml-auto grid size-11 place-items-center rounded-full bg-ink text-white sm:ml-0 lg:hidden"
        >
          <AnimatePresence initial={false} mode="wait">
            <motion.span
              key={open ? "close" : "open"}
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </motion.span>
          </AnimatePresence>
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        </button>
      </motion.div>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-nav"
            aria-label="Main"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: -8,
              scale: 0.98,
              transition: { duration: 0.15 },
            }}
            transition={{ duration: 0.28, ease: EASE }}
            style={{ transformOrigin: "top right" }}
            className="mx-auto mt-2 max-h-[calc(100svh-6rem)] max-w-7xl overflow-y-auto rounded-3xl border border-rule bg-white p-3 shadow-[0_20px_40px_-24px_rgb(26_20_16/0.5)] lg:hidden"
          >
            <motion.ul
              className="flex flex-col"
              variants={mobileList}
              initial="hidden"
              animate="shown"
            >
              {nav
                .flatMap((item) =>
                  "children" in item ? item.children : [item],
                )
                .map((l) => (
                  <motion.li key={l.href} variants={mobileItem}>
                    <Link
                      href={l.href}
                      onClick={close}
                      aria-current={
                        isActive(pathname, l.href) ? "page" : undefined
                      }
                      className="block rounded-2xl px-4 py-3 font-display text-xl font-semibold text-ink hover:bg-paper aria-[current=page]:text-tangerine-700"
                    >
                      {l.label}
                    </Link>
                  </motion.li>
                ))}
            </motion.ul>
            <div className="mt-2 grid gap-2 sm:hidden">
              <LibraryLink onClick={close} className="justify-center py-3" />
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

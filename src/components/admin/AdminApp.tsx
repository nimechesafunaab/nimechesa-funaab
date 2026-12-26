"use client";

import type { Session } from "@supabase/supabase-js";
import {
  ArrowLeft,
  Award,
  Calendar,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  ShieldAlert,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Bolt } from "@/components/site/motifs/Bolt";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import { supabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Manager, type Config } from "./Manager";
import { Messages } from "./Messages";

const sections: Config[] = [
  {
    label: "Announcements",
    table: "announcements",
    order: "published_at",
    fields: [
      { name: "title" },
      { name: "body", type: "textarea" },
      {
        name: "file_url",
        type: "file",
        accept: "application/pdf",
        optional: true,
      },
    ],
  },
  {
    label: "Events",
    table: "events",
    order: "starts_at",
    fields: [
      { name: "title" },
      { name: "description", type: "textarea", optional: true },
      { name: "location", optional: true },
      { name: "starts_at", type: "datetime-local" },
    ],
  },
  {
    label: "Student of the week",
    table: "students_of_week",
    order: "week_start",
    fields: [
      { name: "week_start", type: "date" },
      { name: "name" },
      { name: "level" },
      { name: "reason", type: "textarea" },
      {
        name: "photo_url",
        type: "file",
        accept: "image/jpeg,image/png,image/webp",
        optional: true,
      },
    ],
  },
];

const navMeta = [
  {
    label: "Announcements",
    eyebrow: "Notices",
    description: "Publish and manage department announcements and memos.",
    icon: Megaphone,
  },
  {
    label: "Events",
    eyebrow: "Calendar",
    description: "Schedule upcoming activities and maintain the event archive.",
    icon: Calendar,
  },
  {
    label: "Student of the week",
    eyebrow: "Recognition",
    description: "Spotlight standout students across levels.",
    icon: Award,
  },
  {
    label: "Messages",
    eyebrow: "Moderation",
    description: "Review and remove messages posted in the discussion room.",
    icon: MessageSquare,
  },
];

const inputClass =
  "w-full rounded-2xl border border-rule bg-paper/60 px-4 py-2.5 text-sm text-ink placeholder:text-steel/70 transition-colors focus:border-fern focus:bg-white focus:outline-none focus:ring-2 focus:ring-tangerine/30";

function BrandMark() {
  return (
    <Link
      href="/"
      className="group inline-flex items-center gap-2.5 rounded-full pr-2"
    >
      <span className="grid size-9 place-items-center rounded-full bg-tangerine text-ink">
        <GearIcon
          teeth={9}
          className="size-6 transition-transform duration-700 ease-out group-hover:rotate-[160deg] motion-reduce:transition-none"
        />
      </span>
      <span className="leading-none">
        <span className="block font-display text-base font-bold tracking-tight text-ink font-stretch-semi-expanded">
          NiMechESa
        </span>
        <span className="block font-mono text-[10px] tracking-[0.25em] text-steel">
          FUNAAB
        </span>
      </span>
    </Link>
  );
}

export function AdminApp() {
  const [session, setSession] = useState<Session | null>();
  const [check, setCheck] = useState<{ id: string; ok: boolean }>();
  const [tab, setTab] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState("");
  const userId = session?.user.id;
  const active = navMeta[tab] ?? navMeta[0];

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, s) =>
      setSession(s),
    );
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) return;
    supabase
      .rpc("is_admin")
      .then(({ data }) => setCheck({ id: userId, ok: data === true }));
  }, [userId]);

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    setError(error?.message ?? "");
  }

  function selectTab(index: number) {
    setTab(index);
    setMenuOpen(false);
  }

  if (session === undefined) {
    return (
      <div className="grid min-h-dvh place-items-center bg-white p-6">
        <p className="font-mono text-xs tracking-[0.2em] text-steel uppercase">
          Loading…
        </p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-dvh flex-col bg-white p-2 sm:p-3">
        <div className="relative flex flex-1 flex-col overflow-hidden rounded-[24px] bg-paper p-5 sm:rounded-[32px] sm:p-8">
          <Bolt className="absolute top-4 left-4 size-4 text-ink/25 sm:top-5 sm:left-5" />
          <Bolt className="absolute top-4 right-4 size-4 text-ink/25 sm:top-5 sm:right-5" />
          <GearIcon
            teeth={28}
            bore={7}
            className="pointer-events-none absolute -right-24 -bottom-28 size-96 animate-[spin_90s_linear_infinite] text-tangerine/10 motion-reduce:animate-none sm:-right-12"
          />
          <div className="relative mx-auto flex w-full max-w-7xl items-center justify-between pt-2">
            <BrandMark />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-fern"
            >
              <ArrowLeft className="size-4" />
              Back to site
            </Link>
          </div>
          <div className="relative flex flex-1 items-center justify-center py-12">
            <form
              onSubmit={login}
              className="w-full max-w-md rounded-3xl border border-rule bg-white p-6 shadow-[0_24px_48px_-32px_rgb(26_20_16/0.35)] sm:p-8"
            >
              <p className="font-mono text-xs tracking-[0.2em] text-fern uppercase">
                / Admin
              </p>
              <h1 className="mt-3 font-display text-3xl leading-[1.05] font-extrabold tracking-[-0.03em] text-maroon font-stretch-semi-expanded sm:text-4xl">
                Admin login
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-steel">
                Sign in to manage announcements, events, student of the week and
                messages.
              </p>
              <div className="mt-6 grid gap-4">
                <label className="grid gap-1.5">
                  <span className="font-mono text-[11px] tracking-[0.16em] text-steel uppercase">
                    Email
                  </span>
                  <input
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="admin@example.com"
                    className={inputClass}
                  />
                </label>
                <label className="grid gap-1.5">
                  <span className="font-mono text-[11px] tracking-[0.16em] text-steel uppercase">
                    Password
                  </span>
                  <input
                    name="password"
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className={inputClass}
                  />
                </label>
              </div>
              <button className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-tangerine px-5 py-2.5 text-sm font-semibold text-ink transition-colors duration-300 hover:bg-fern hover:text-white">
                Log in
              </button>
              {error && (
                <p
                  role="alert"
                  className="mt-4 rounded-2xl border border-maroon/20 bg-maroon/5 px-4 py-2.5 text-sm text-maroon"
                >
                  {error}
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    );
  }

  const sidebarNav = (
    <nav aria-label="Admin sections" className="grid gap-1">
      {navMeta.map((item, i) => {
        const Icon = item.icon;
        const isActive = i === tab;
        return (
          <button
            key={item.label}
            type="button"
            onClick={() => selectTab(i)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors",
              isActive
                ? "bg-tangerine font-semibold text-ink shadow-[0_8px_20px_-14px_rgb(26_20_16/0.5)]"
                : "text-steel hover:bg-white hover:text-ink",
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh bg-white">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-rule bg-paper p-5 lg:flex xl:w-72">
        <div className="flex items-center justify-between">
          <BrandMark />
        </div>
        <p className="mt-7 mb-2 px-3 font-mono text-[10px] tracking-[0.2em] text-fern uppercase">
          / Admin console
        </p>
        {sidebarNav}

        <div className="mt-auto grid gap-3 border-t border-rule pt-4">
          {session.user.email && (
            <div className="rounded-2xl border border-rule bg-white px-3.5 py-2.5">
              <p className="font-mono text-[10px] tracking-[0.16em] text-steel uppercase">
                Signed in
              </p>
              <p className="mt-0.5 truncate text-xs font-medium text-ink">
                {session.user.email}
              </p>
            </div>
          )}
          <div className="grid gap-1.5">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full border border-rule bg-white px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-fern"
            >
              <ArrowLeft className="size-3.5" />
              View public site
            </Link>
            <button
              type="button"
              onClick={() => supabase.auth.signOut()}
              className="inline-flex items-center gap-2 rounded-full border border-rule bg-white px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-maroon hover:text-maroon"
            >
              <LogOut className="size-3.5" />
              Log out
            </button>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-rule bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8 lg:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-controls="admin-mobile-nav"
                onClick={() => setMenuOpen((o) => !o)}
                className="grid size-10 shrink-0 place-items-center rounded-full border border-rule bg-paper text-ink lg:hidden"
              >
                {menuOpen ? (
                  <X className="size-4" />
                ) : (
                  <Menu className="size-4" />
                )}
                <span className="sr-only">
                  {menuOpen ? "Close menu" : "Open menu"}
                </span>
              </button>
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.2em] text-fern uppercase">
                  / {active.eyebrow}
                </p>
                <h1 className="truncate font-display text-xl font-extrabold tracking-[-0.025em] text-maroon font-stretch-semi-expanded sm:text-2xl">
                  {active.label}
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="hidden items-center gap-1.5 rounded-full border border-rule bg-white px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-fern sm:inline-flex lg:hidden"
              >
                <ArrowLeft className="size-3.5" />
                View site
              </Link>
              <button
                type="button"
                onClick={() => supabase.auth.signOut()}
                className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-white px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-maroon hover:text-maroon lg:hidden"
              >
                <LogOut className="size-3.5" />
                <span className="hidden sm:inline">Log out</span>
              </button>
              <p className="hidden max-w-sm text-right text-xs text-steel xl:block">
                {active.description}
              </p>
            </div>
          </div>

          {/* Mobile slide-down nav */}
          {menuOpen && (
            <div
              id="admin-mobile-nav"
              className="mt-3 rounded-3xl border border-rule bg-paper p-3 lg:hidden"
            >
              {sidebarNav}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
                {session.user.email && (
                  <p className="truncate text-xs text-steel">
                    {session.user.email}
                  </p>
                )}
                <Link
                  href="/"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-white px-3.5 py-1.5 text-xs font-semibold text-ink"
                >
                  <ArrowLeft className="size-3.5" />
                  View site
                </Link>
              </div>
            </div>
          )}
        </header>

        {/* Workspace */}
        <main className="flex-1 bg-paper/35 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            {check?.id !== userId ? (
              <p className="rounded-3xl border border-dashed border-rule bg-white p-8 text-center font-mono text-xs tracking-[0.18em] text-steel uppercase">
                Checking access…
              </p>
            ) : !check?.ok ? (
              <div className="mx-auto max-w-md rounded-3xl border border-maroon/20 bg-white p-8 text-center">
                <ShieldAlert className="mx-auto size-8 text-maroon" />
                <h2 className="mt-4 font-display text-xl font-bold text-ink">
                  Access restricted
                </h2>
                <p className="mt-2 text-sm text-steel">
                  This account is not an admin.
                </p>
                <button
                  type="button"
                  onClick={() => supabase.auth.signOut()}
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-paper px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-tangerine/20"
                >
                  <LogOut className="size-4" />
                  Log out
                </button>
              </div>
            ) : tab === sections.length ? (
              <Messages />
            ) : (
              <Manager key={sections[tab].table} {...sections[tab]} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

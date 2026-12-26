"use client";

import { MessageSquare, Send } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { GearIcon } from "@/components/site/motifs/GearIcon";
import type { ChatMessage } from "@/types/site";
import { supabase } from "@/lib/supabase/client";

const NAME_KEY = "chat-name";
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const readName = () => localStorage.getItem(NAME_KEY) ?? "";
const saveName = (name: string) => {
  if (name) localStorage.setItem(NAME_KEY, name);
  else localStorage.removeItem(NAME_KEY);
  listeners.forEach((fn) => fn());
};

const sampleMessages: ChatMessage[] = [
  {
    id: 1,
    author: "Sample student",
    body: "This is a sample message.",
    created_at: "2026-12-26T09:00:00+01:00",
  },
];

const time = new Intl.DateTimeFormat("en-NG", {
  timeStyle: "short",
  timeZone: "Africa/Lagos",
});
const field =
  "min-w-0 flex-1 rounded-full border border-rule bg-paper/60 px-4 py-2.5 text-sm text-ink placeholder:text-steel/70 transition-colors focus:border-fern focus:bg-white focus:outline-none focus:ring-2 focus:ring-tangerine/30";
const button =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-tangerine px-5 py-2.5 text-sm font-semibold text-ink transition-colors duration-300 hover:bg-fern hover:text-white";

export function ChatRoom() {
  const name = useSyncExternalStore(subscribe, readName, () => "");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [live, setLive] = useState(false);
  const list = useRef<HTMLUListElement>(null);

  const add = (incoming: ChatMessage[]) =>
    setMessages((current) =>
      [
        ...new Map([...current, ...incoming].map((m) => [m.id, m])).values(),
      ].sort((a, b) => a.id - b.id),
    );

  useEffect(() => {
    if (!name) return; // connect only after joining
    const load = async () => {
      const { data } = await supabase
        .from("messages")
        .select("*")
        .order("id", { ascending: false })
        .limit(100);
      if (data) add(data);
    };
    load();

    const channel = supabase
      .channel(`chat-${Math.random()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (p) => add([p.new as ChatMessage]),
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "messages" },
        (p) =>
          setMessages((current) => current.filter((m) => m.id !== p.old.id)),
      )
      .subscribe((status) => {
        setLive(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") load();
      });

    return () => void supabase.removeChannel(channel);
  }, [name]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [messages]);

  function join(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get("name")).trim();
    if (value.length >= 2) saveName(value);
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ author: name, body: draft }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) return setError(data?.error ?? "Could not send.");
    add([data]);
    setDraft("");
    setError("");
  }

  if (!name) {
    return (
      <div className="relative mx-auto max-w-xl overflow-hidden rounded-3xl border border-rule bg-white p-6 sm:p-8">
        <GearIcon
          teeth={18}
          bore={4}
          className="pointer-events-none absolute -right-10 -bottom-10 size-40 text-tangerine/10"
        />
        <div className="relative">
          <p className="font-mono text-xs tracking-[0.2em] text-fern uppercase">
            / Join the room
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-ink font-stretch-semi-expanded">
            Pick a display name
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-steel">
            Enter a name to join the department discussion. It is saved in this
            browser only.
          </p>
          <form
            onSubmit={join}
            className="mt-6 flex flex-col gap-3 sm:flex-row"
          >
            <input
              name="name"
              required
              minLength={2}
              maxLength={40}
              placeholder="Your display name"
              aria-label="Display name"
              className={field}
            />
            <button className={button}>
              <MessageSquare className="size-4" />
              Join chat
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-rule bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-paper/50 px-5 py-3.5 sm:px-6">
        <p className="font-mono text-[11px] tracking-[0.18em] text-fern uppercase">
          / Discussion room
        </p>
        <div className="flex flex-wrap items-center gap-3 text-sm text-steel">
          <span>
            Posting as <span className="font-semibold text-ink">{name}</span>
          </span>
          <button
            type="button"
            onClick={() => saveName("")}
            className="rounded-full border border-rule bg-white px-3 py-1 text-xs font-medium text-ink transition-colors hover:border-fern"
          >
            Change name
          </button>
        </div>
      </div>
      <div className="p-4 sm:p-6">
        <ul
          ref={list}
          aria-live="polite"
          className="flex h-[50svh] flex-col gap-3 overflow-y-auto pr-1"
        >
          {messages.map((m) => {
            const mine = m.author === name;
            return (
              <li
                key={m.id}
                className={
                  mine
                    ? "max-w-[85%] self-end rounded-2xl border border-tangerine/30 bg-tangerine/10 px-4 py-3"
                    : "max-w-[85%] self-start rounded-2xl border border-rule bg-paper px-4 py-3"
                }
              >
                <p className="font-mono text-[11px] tracking-[0.12em] text-fern uppercase">
                  {m.author} · {time.format(new Date(m.created_at))}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
                  {m.body}
                </p>
              </li>
            );
          })}
        </ul>
        <form
          onSubmit={send}
          className="mt-4 flex flex-col gap-2 border-t border-rule pt-4 sm:flex-row"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={500}
            placeholder="Type a message"
            aria-label="Message"
            className={field}
          />
          <button className={button}>
            <Send className="size-4" />
            Send
          </button>
        </form>
        <p className="mt-2 text-xs text-steel">
          {error || `${draft.length}/500`}
          {!live && " · Not live yet. Refresh if new messages don't appear."}
        </p>
      </div>
    </div>
  );
}

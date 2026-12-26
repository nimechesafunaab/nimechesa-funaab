"use client";

import { RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { ChatMessage } from "@/types/site";

const format = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Lagos",
});

export function Messages() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from("messages")
      .select("*")
      .order("id", { ascending: false })
      .limit(100)
      .then(({ data, error }) => {
        setMessages(data ?? []);
        setError(error?.message ?? "");
      });
  }, [version]);

  async function remove(id: number) {
    if (!confirm("Delete this message?")) return;
    const { error } = await supabase.from("messages").delete().eq("id", id);
    if (error) return setError(error.message);
    setVersion((v) => v + 1);
  }

  return (
    <div className="rounded-3xl border border-rule bg-white p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-fern uppercase">
            / Moderation
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-ink font-stretch-semi-expanded">
            Discussion messages
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-paper px-3 py-1 font-mono text-xs text-steel">
            {messages.length} {messages.length === 1 ? "message" : "messages"}
          </span>
          <button
            type="button"
            onClick={() => setVersion((v) => v + 1)}
            className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-white px-4 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-fern"
          >
            <RefreshCw className="size-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-2xl border border-maroon/20 bg-maroon/5 px-4 py-2.5 text-sm text-maroon"
        >
          {error}
        </p>
      )}

      {messages.length ? (
        <ul className="mt-5 grid gap-3">
          {messages.map((m) => (
            <li
              key={m.id}
              className="flex flex-col gap-3 rounded-2xl border border-rule bg-paper/45 p-4 transition-colors hover:bg-paper sm:flex-row sm:items-start"
            >
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[11px] tracking-[0.14em] text-fern uppercase">
                  {m.author}
                  {m.created_at && (
                    <span className="text-steel">
                      {" "}
                      · {format.format(new Date(m.created_at))}
                    </span>
                  )}
                </p>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
                  {m.body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => remove(m.id)}
                className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-maroon/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-maroon transition-colors hover:bg-maroon/5"
              >
                <Trash2 className="size-3.5" />
                Delete
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 rounded-2xl border border-dashed border-rule p-8 text-center text-sm text-steel">
          No discussion messages yet.
        </p>
      )}
    </div>
  );
}

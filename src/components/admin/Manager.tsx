"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";

type Field = {
  name: string;
  type?: "textarea" | "date" | "datetime-local" | "file";
  accept?: string;
  optional?: boolean;
};

export type Config = {
  label: string;
  table: string;
  order: string;
  fields: Field[];
};
type Row = { id: number } & Record<string, string | number | null>;

// Events are entered and shown in Lagos time (UTC+1)
const toInput = (field: Field, value: Row[string] | undefined) => {
  if (!value) return "";
  if (field.type !== "datetime-local") return String(value);
  return new Date(Date.parse(String(value)) + 3_600_000)
    .toISOString()
    .slice(0, 16);
};

const removeFiles = async (urls: unknown[]) => {
  const paths = urls.flatMap((u) =>
    typeof u === "string" && u.includes("/uploads/")
      ? [u.split("/uploads/")[1]]
      : [],
  );
  if (paths.length) await supabase.storage.from("uploads").remove(paths);
};

const fieldClass =
  "w-full rounded-2xl border border-rule bg-paper/60 px-4 py-2.5 text-sm text-ink placeholder:text-steel/70 transition-colors focus:border-fern focus:bg-white focus:outline-none focus:ring-2 focus:ring-tangerine/30";

export function Manager({ label, table, order, fields }: Config) {
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Row | null>(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from(table)
      .select("*")
      .order(order, { ascending: false })
      .then(({ data, error }) => {
        setRows(data ?? []);
        if (error) setError(error.message);
      });
  }, [table, order, version]);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formElement = e.currentTarget;
    const form = new FormData(formElement);
    const values: Record<string, string | null> = {};
    const replaced: unknown[] = [];

    for (const f of fields) {
      if (f.type === "file") {
        const file = form.get(f.name) as File;
        if (!file.size) continue; // keep the existing file
        const path = `${crypto.randomUUID()}.${file.name.split(".").pop()}`;
        const { error } = await supabase.storage
          .from("uploads")
          .upload(path, file);
        if (error) return setError(error.message);
        values[f.name] = supabase.storage
          .from("uploads")
          .getPublicUrl(path).data.publicUrl;
        replaced.push(editing?.[f.name]);
      } else {
        const v = String(form.get(f.name)).trim();
        values[f.name] =
          f.type === "datetime-local" ? `${v}:00+01:00` : v || null;
      }
    }

    const { error } = editing
      ? await supabase.from(table).update(values).eq("id", editing.id)
      : await supabase.from(table).insert(values);
    if (error) return setError(error.message);
    await removeFiles(replaced);
    formElement.reset();
    setEditing(null);
    setError("");
    setVersion((v) => v + 1);
  }

  async function remove(id: number) {
    if (!confirm("Delete this item?")) return;
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) return setError(error.message);
    const row = rows.find((r) => r.id === id);
    await removeFiles(
      fields.filter((f) => f.type === "file").map((f) => row?.[f.name]),
    );
    if (editing?.id === id) setEditing(null);
    setVersion((v) => v + 1);
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <form
        key={editing?.id ?? "new"}
        onSubmit={save}
        className="rounded-3xl border border-rule bg-white p-6 sm:p-7"
      >
        <p className="font-mono text-[11px] tracking-[0.18em] text-fern uppercase">
          / {editing ? "Edit entry" : "New entry"}
        </p>
        <h2 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-ink font-stretch-semi-expanded">
          {editing
            ? `Update ${label.toLowerCase()}`
            : `Add ${label.toLowerCase()}`}
        </h2>
        <div className="mt-5 grid gap-4">
          {fields.map((f) => {
            const props = {
              name: f.name,
              required: !f.optional,
              defaultValue:
                f.type === "file" ? undefined : toInput(f, editing?.[f.name]),
              className: fieldClass,
            };
            return (
              <label key={f.name} className="grid gap-1.5">
                <span className="font-mono text-[11px] tracking-[0.16em] text-steel uppercase">
                  {f.name.replaceAll("_", " ")}
                  {f.optional && (
                    <span className="ml-1.5 text-steel/70">(optional)</span>
                  )}
                </span>
                {f.type === "textarea" ? (
                  <textarea rows={4} {...props} />
                ) : (
                  <input type={f.type ?? "text"} accept={f.accept} {...props} />
                )}
              </label>
            );
          })}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <button className="inline-flex items-center justify-center rounded-full bg-tangerine px-6 py-2.5 text-sm font-semibold text-ink transition-colors duration-300 hover:bg-fern hover:text-white">
            {editing ? "Save changes" : "Add entry"}
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="inline-flex items-center justify-center rounded-full border border-rule bg-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-fern"
            >
              Cancel
            </button>
          )}
        </div>
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-2xl border border-maroon/20 bg-maroon/5 px-4 py-2.5 text-sm text-maroon"
          >
            {error}
          </p>
        )}
      </form>

      <div className="rounded-3xl border border-rule bg-white p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] tracking-[0.18em] text-fern uppercase">
              / Published
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-ink font-stretch-semi-expanded">
              {label}
            </h2>
          </div>
          <span className="rounded-full bg-paper px-3 py-1 font-mono text-xs text-steel">
            {rows.length} {rows.length === 1 ? "item" : "items"}
          </span>
        </div>
        {rows.length ? (
          <ul className="mt-5 grid gap-3">
            {rows.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-rule bg-paper/45 p-4 transition-colors hover:bg-paper"
              >
                <span className="min-w-0 flex-1 truncate font-medium text-ink">
                  {r.title ?? r.name}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(r)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-fern"
                  >
                    <Pencil className="size-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(r.id)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-maroon/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-maroon transition-colors hover:bg-maroon/5"
                  >
                    <Trash2 className="size-3.5" />
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 rounded-2xl border border-dashed border-rule p-8 text-center text-sm text-steel">
            No {label.toLowerCase()} yet. Use the form to add the first entry.
          </p>
        )}
      </div>
    </div>
  );
}

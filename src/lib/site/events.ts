import { cacheLife } from "next/cache";
import { supabase } from "@/lib/supabase/client";
import type { SiteEvent } from "@/types/site";

export async function getEvents() {
    "use cache";
    cacheLife("minutes");

    const { data, error } = await supabase.from("events").select("*").order("starts_at");
    if (error) throw new Error(error.message);

    const events: SiteEvent[] = data;
    const now = Date.now();
    return {
        upcoming: events.filter((e) => Date.parse(e.starts_at) >= now),
        past: events.filter((e) => Date.parse(e.starts_at) < now).reverse(),
    };
}
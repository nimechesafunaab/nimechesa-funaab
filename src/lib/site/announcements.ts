import { cacheLife } from "next/cache";
import { supabase } from "@/lib/supabase/client";
import type { Announcement } from "@/types/site";

export async function getAnnouncements(): Promise<Announcement[]> {
    "use cache";
    cacheLife("minutes");

    const { data, error } = await supabase.from("announcements").select("*").order("published_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
}
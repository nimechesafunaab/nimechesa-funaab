import { cacheLife } from "next/cache";
import { supabase } from "@/lib/supabase/client";
import type { StudentOfWeek } from "@/types/site";

export async function getStudentsOfWeek(): Promise<StudentOfWeek[]> {
    "use cache";
    cacheLife("minutes");

    const { data, error } = await supabase.from("students_of_week").select("*").order("week_start", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
}
import { createClient } from "@supabase/supabase-js";
import { createHash, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

const schema = z.object({
    author: z.string().trim().min(2).max(40),
    body: z.string().trim().min(1).max(500),
});
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return fail("Check your name and message.", 400);

    const secret = process.env.SUPABASE_SECRET_KEY!;
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, secret, { auth: { persistSession: false } });

    const jar = await cookies();
    const saved = z.uuid().safeParse(jar.get("chat-device")?.value);
    const device = saved.success ? saved.data : randomUUID();
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
    const ipHash = createHash("sha256").update(ip + secret).digest("hex");

    const since = new Date(Date.now() - 60_000).toISOString();
    const count = (pattern: string) =>
        db.from("message_senders").select("*", { count: "exact", head: true }).like("sender_key", pattern).gte("created_at", since);

    // 5 a minute per device; 60 per IP, since many students can share one
    const [byDevice, byIp] = await Promise.all([count(`%:${device}`), count(`${ipHash}:%`)]);
    if (byDevice.error || byIp.error) return fail("Could not send.", 500);
    if ((byDevice.count ?? 0) >= 5 || (byIp.count ?? 0) >= 60) return fail("Too many messages. Wait a minute.", 429);

    const { data, error } = await db.from("messages").insert(parsed.data).select().single();
    if (error) return fail("Could not send.", 500);

    const sender = await db.from("message_senders").insert({ message_id: data.id, sender_key: `${ipHash}:${device}` });
    if (sender.error) {
        await db.from("messages").delete().eq("id", data.id);
        return fail("Could not send.", 500);
    }

    jar.set("chat-device", device, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365 });
    return NextResponse.json(data, { status: 201 });
}
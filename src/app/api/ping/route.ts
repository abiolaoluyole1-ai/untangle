import { NextResponse } from "next/server";
import { latestPublic } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Called once a day by Vercel Cron so the free Supabase project never pauses from inactivity. */
export async function GET() {
  const maps = await latestPublic(1).catch(() => null);
  return NextResponse.json({ ok: maps !== null, at: new Date().toISOString() });
}

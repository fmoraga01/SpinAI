import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { AaFetchError, fetchAllAaModels, toAiModelRow, type AiModelRow } from "@/lib/artificialAnalysis";

export async function GET(req: NextRequest) {
  const secret = req.headers.get("x-cron-secret");
  if (!secret || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.AA_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "AA_API_KEY not configured" }, { status: 500 });
  }

  let models;
  try {
    models = await fetchAllAaModels(apiKey);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const upstreamStatus = err instanceof AaFetchError ? err.status : undefined;
    console.error("[refresh-state-of-ai]", msg);
    return NextResponse.json({ error: "Fetch failed", detail: msg, upstreamStatus }, { status: 502 });
  }

  const now = new Date().toISOString();
  const rows = models
    .map((m) => toAiModelRow(m, now))
    .filter((r): r is AiModelRow => r !== null);

  if (rows.length === 0) {
    console.error("[refresh-state-of-ai] La API no devolvió modelos");
    return NextResponse.json({ error: "La API no devolvió modelos" }, { status: 502 });
  }

  const { error } = await getSupabaseAdmin().from("ai_models").upsert(rows, { onConflict: "id" });
  if (error) {
    console.error("[refresh-state-of-ai] upsert:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, upserted: rows.length });
}

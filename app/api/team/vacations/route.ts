import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { rowToVacation } from "@/lib/teamRows";
import { countBusinessDays } from "@/lib/vacationDates";
import { VacationStatus } from "@/lib/types";

export async function GET(req: NextRequest) {
  const authed = await isAuthenticated(req);
  if (!authed) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const db = getSupabaseAdmin();
  const { data, error } = await db.from("vacations").select("*").order("start_date");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json((data ?? []).map(rowToVacation));
}

export async function POST(req: NextRequest) {
  const authed = await isAuthenticated(req);
  if (!authed) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const body = await req.json();
  const { memberId, memberName, startDate, endDate, status, notes } = body ?? {};
  if (!memberId || !memberName?.trim() || !startDate || !endDate) {
    return NextResponse.json(
      { error: "Campos requeridos faltantes: memberId, memberName, startDate, endDate" },
      { status: 400 }
    );
  }
  if (endDate < startDate) {
    return NextResponse.json({ error: "La fecha de término debe ser posterior a la de inicio" }, { status: 400 });
  }
  const resolvedStatus: VacationStatus = status === "aprobada" ? "aprobada" : "pendiente";

  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from("vacations")
    .insert({
      member_id: memberId,
      member_name: memberName.trim(),
      start_date: startDate,
      end_date: endDate,
      business_days: countBusinessDays(startDate, endDate),
      status: resolvedStatus,
      notes: notes?.trim() || null,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(rowToVacation(data), { status: 201 });
}
